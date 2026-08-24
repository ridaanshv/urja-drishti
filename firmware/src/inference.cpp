#include "inference.h"
#include <esp_log.h>

// TensorFlow Lite Micro headers
#include "tensorflow/lite/micro/micro_interpreter.h"
#include "tensorflow/lite/micro/micro_mutable_op_resolver.h"
#include "tensorflow/lite/schema/schema_generated.h"

static const char* TAG = "INFERENCE";

// Embedded model (placeholder — replace with actual .tflite model bytes)
// Generated via: xxd -i model.tflite > model_data.h
// For now, we declare an extern that should be linked from model_data.cpp
extern const unsigned char g_model_data[];
extern const unsigned int g_model_data_len;

// TFLite Micro arena
static uint8_t tensor_arena[TFLITE_ARENA_SIZE] __attribute__((aligned(16)));

// Interpreter state
static tflite::MicroInterpreter* interpreter = nullptr;
static TfLiteTensor* input_tensor = nullptr;
static TfLiteTensor* output_tensor = nullptr;

bool inference_init() {
    const tflite::Model* model = tflite::GetModel(g_model_data);
    if (model->version() != TFLITE_SCHEMA_VERSION) {
        ESP_LOGE(TAG, "Model schema version mismatch: got %d, expected %d",
                 model->version(), TFLITE_SCHEMA_VERSION);
        return false;
    }

    // Register only the ops we need (keeps binary small)
    static tflite::MicroMutableOpResolver<6> resolver;
    resolver.AddFullyConnected();
    resolver.AddRelu();
    resolver.AddSoftmax();
    resolver.AddQuantize();
    resolver.AddDequantize();
    resolver.AddReshape();

    static tflite::MicroInterpreter static_interpreter(
        model, resolver, tensor_arena, TFLITE_ARENA_SIZE);
    interpreter = &static_interpreter;

    TfLiteStatus status = interpreter->AllocateTensors();
    if (status != kTfLiteOk) {
        ESP_LOGE(TAG, "AllocateTensors() failed");
        return false;
    }

    input_tensor = interpreter->input(0);
    output_tensor = interpreter->output(0);

    ESP_LOGI(TAG, "TFLite Micro initialized — arena used: %d/%d bytes",
             interpreter->arena_used_bytes(), TFLITE_ARENA_SIZE);
    ESP_LOGI(TAG, "Input shape: [%d], Output shape: [%d]",
             input_tensor->dims->data[1], output_tensor->dims->data[1]);

    return true;
}

bool inference_run(const dsp_result_t* dsp, float delta_t, inference_result_t* result) {
    if (!interpreter) {
        ESP_LOGE(TAG, "Interpreter not initialized");
        return false;
    }

    // Pack input features: [h1_mag, h3_ratio, h5_ratio, delta_t, rms_vibration]
    // For int8 quantized model, we scale based on the model's quantization params
    if (input_tensor->type == kTfLiteFloat32) {
        float* input_data = input_tensor->data.f;
        input_data[0] = dsp->h1_magnitude;
        input_data[1] = dsp->h3_ratio;
        input_data[2] = dsp->h5_ratio;
        input_data[3] = delta_t;
        input_data[4] = dsp->rms_vibration;
    } else if (input_tensor->type == kTfLiteInt8) {
        int8_t* input_data = input_tensor->data.int8;
        float scale = input_tensor->params.scale;
        int32_t zero_point = input_tensor->params.zero_point;

        float features[MODEL_INPUT_SIZE] = {
            dsp->h1_magnitude, dsp->h3_ratio, dsp->h5_ratio,
            delta_t, dsp->rms_vibration
        };

        for (int i = 0; i < MODEL_INPUT_SIZE; i++) {
            int32_t quantized = (int32_t)(features[i] / scale) + zero_point;
            // Clamp to int8 range
            if (quantized < -128) quantized = -128;
            if (quantized > 127) quantized = 127;
            input_data[i] = (int8_t)quantized;
        }
    }

    // Run inference
    TfLiteStatus status = interpreter->Invoke();
    if (status != kTfLiteOk) {
        ESP_LOGE(TAG, "Invoke() failed");
        return false;
    }

    // Extract outputs
    if (output_tensor->type == kTfLiteFloat32) {
        result->thi_score = (uint8_t)fminf(fmaxf(output_tensor->data.f[0], 0.0f), 100.0f);
        result->fault_code = (uint8_t)fminf(fmaxf(output_tensor->data.f[1], 0.0f), 15.0f);
    } else if (output_tensor->type == kTfLiteInt8) {
        float scale = output_tensor->params.scale;
        int32_t zp = output_tensor->params.zero_point;
        float thi_f = (output_tensor->data.int8[0] - zp) * scale;
        float fault_f = (output_tensor->data.int8[1] - zp) * scale;
        result->thi_score = (uint8_t)fminf(fmaxf(thi_f, 0.0f), 100.0f);
        result->fault_code = (uint8_t)fminf(fmaxf(fault_f, 0.0f), 15.0f);
    }

    // Confidence from softmax layer or heuristic
    result->confidence = 12; // Placeholder — would come from softmax probability

    ESP_LOGD(TAG, "Inference: THI=%d fault=0x%02X conf=%d",
             result->thi_score, result->fault_code, result->confidence);

    return true;
}
