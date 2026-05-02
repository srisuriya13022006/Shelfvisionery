import cv2
from ultralytics import YOLO
import torch

# -----------------------------------
# CONFIG & OPTIMIZATION
# -----------------------------------
MODEL_PATH = "models/best.pt"
CONFIDENCE_THRESHOLD = 0.20
IMG_SIZE = 320  # Reduced from 640 for massive speed boost
FRAME_SKIP = 2  # Process every 2nd frame to reduce load

# Select device (CUDA for Nvidia, MPS for Apple Silicon, CPU otherwise)
device = "cuda" if torch.cuda.is_available() else "mps" if torch.backends.mps.is_available() else "cpu"
print(f"Using device: {device}")

# -----------------------------------
# LOAD YOLO MODEL
# -----------------------------------
model = YOLO(MODEL_PATH)
model.to(device)

# Optional: Export to ONNX or TensorRT for even faster speeds on production
# model.export(format="onnx") 

# -----------------------------------
# START WEBCAM
# -----------------------------------
cap = cv2.VideoCapture(0)
cap.set(cv2.CAP_PROP_FRAME_WIDTH, 640)  # Limit webcam resolution
cap.set(cv2.CAP_PROP_FRAME_HEIGHT, 480)

if not cap.isOpened():
    exit("❌ Failed to open webcam")

frame_count = 0
results = None

while True:
    ret, frame = cap.read()
    if not ret: break

    # Only run inference every X frames
    if frame_count % FRAME_SKIP == 0:
        # stream=True is more efficient for video
        results = model.predict(
            source=frame,
            conf=CONFIDENCE_THRESHOLD,
            imgsz=IMG_SIZE,
            device=device,
            stream=True,
            verbose=False
        )
        # We need to grab the first result from the generator
        current_result = next(results)
    
    # Annotate the frame using the most recent detection
    if 'current_result' in locals():
        annotated_frame = current_result.plot()
    else:
        annotated_frame = frame

    # Display FPS/Info
    cv2.putText(annotated_frame, f"Device: {device} | Size: {IMG_SIZE}", 
                (10, 30), cv2.FONT_HERSHEY_SIMPLEX, 0.6, (0, 255, 0), 2)

    cv2.imshow("YOLO Optimized", annotated_frame)

    frame_count += 1
    if cv2.waitKey(1) & 0xFF == ord("q"):
        break

cap.release()
cv2.destroyAllWindows()