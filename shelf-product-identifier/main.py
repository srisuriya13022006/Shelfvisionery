# import os
# import glob
# import argparse
# from pathlib import Path
# from collections import Counter
# import cv2
# from ultralytics import YOLO
# from PIL import Image
# from sklearn.neighbors import NearestNeighbors

# from src.img2vec_dino2 import Img2VecDino2
# from src.img2vec_resnet18 import Img2VecResnet18 

# MODEL_PATH = "models/best.pt"
# DATA_PATH = "data"
# N_NEIGHBORS = 5
# EMBEDDING_MODEL = "dino2"

# if __name__ == "__main__":
#     parser = argparse.ArgumentParser(description="argument parser")
#     parser.add_argument("--input", help="Input file path", required=True)
#     args = parser.parse_args()

#     # 1. Run YOLO Detection
#     yolo_model = YOLO(MODEL_PATH)
    
#     # We capture the 'results' to get the exact folder YOLO creates
#     results = yolo_model.predict(
#         source=args.input,
#         save=True,
#         save_crop=True,
#         conf=0.5,
#         project=DATA_PATH, 
#         name=Path(args.input).stem,
#         exist_ok=True # This forces it to use 'image' instead of 'image2'
#     )

#     # GET THE ACTUAL SAVE PATH FROM YOLO
#     # This prevents the "Classifying 0 objects" error
#     actual_save_dir = Path(results[0].save_dir)
#     print(f"--- YOLO saved crops to: {actual_save_dir} ---")

#     # 2. Load embedding model
#     img2vec = Img2VecDino2() if EMBEDDING_MODEL == "dino2" else Img2VecResnet18()

#     # 3. Load Knowledge Base
#     kb_path = os.path.join(DATA_PATH, "knowledge_base", "crops", "object", "**", "*.jpg")
#     kb_imgs = glob.glob(kb_path, recursive=True)

#     if not kb_imgs:
#         print(f"Error: No images found in Knowledge Base path: {kb_path}")
#         exit()

#     classes, embeddings = [], []
#     print("Encoding knowledge base...")
#     for filename in kb_imgs:
#         vec = img2vec.getVec(filename).flatten()
#         classes.append(Path(filename).parent.name)
#         embeddings.append(vec)

#     # 4. Train KNN
#     model_knn = NearestNeighbors(metric="cosine", n_neighbors=N_NEIGHBORS)
#     model_knn.fit(embeddings)

#     # 5. Classify detected crops
#     # We look inside the 'actual_save_dir' provided by YOLO
#     crop_search_path = os.path.join(actual_save_dir, "crops", "object", "*.jpg")
#     detected_imgs = glob.glob(crop_search_path)

#     print(f"Classifying {len(detected_imgs)} detected objects...")

#     for img_path in detected_imgs:
#         vec = img2vec.getVec(img_path).flatten()
#         dists, idx = model_knn.kneighbors([vec])
        
#         brands_nearest_neighbors = [classes[i] for i in idx[0]]
#         product, n = Counter(brands_nearest_neighbors).most_common(1)[0]
#         crop_name = Path(img_path).stem

#         # Save results
#         save_dir = os.path.join(actual_save_dir, "classified_crops", product)
#         os.makedirs(save_dir, exist_ok=True)
        
#         # Move crop to its classified folder
#         new_path = os.path.join(save_dir, f"{crop_name}.jpg")
#         os.replace(img_path, new_path)

#         # Print Output to Terminal
#         prob = n / N_NEIGHBORS
#         output_text = f"RESULT: {crop_name} -> {product} ({prob:.0%} confidence)"
#         print(output_text)

#         # Log to file
#         with open(os.path.join(actual_save_dir, "predictions.txt"), "a") as f:
#             f.write(output_text + "\n")
            
#     print(f"Done! Check results in: {actual_save_dir}")
import os
import glob
import cv2
from pathlib import Path
from collections import Counter, deque

from ultralytics import YOLO
from sklearn.neighbors import NearestNeighbors

from src.img2vec_dino2 import Img2VecDino2
from src.img2vec_resnet18 import Img2VecResnet18


MODEL_PATH = "models/best.pt"
DATA_PATH = "data"
N_NEIGHBORS = 5
EMBEDDING_MODEL = "dino2"
# Frame smoothing settings
BUFFER_SIZE = 5
MIN_DETECTIONS = 3

# Product memory buffer
product_memory = {}

# Process every N frames (for better performance)
FRAME_SKIP = 10


# ---------------------------------------------------
# Load Knowledge Base
# ---------------------------------------------------
def load_knowledge_base(img2vec):

    kb_path = os.path.join(
        DATA_PATH,
        "knowledge_base",
        "crops",
        "object",
        "**",
        "*.*",
    )

    kb_imgs = glob.glob(kb_path, recursive=True)

    if not kb_imgs:
         print("⚠ No knowledge base images found")
         print("Server will start. Please add products from Inventory.")

         return [], []

    classes = []
    embeddings = []

    print("Encoding Knowledge Base...")

    for filename in kb_imgs:
        vec = img2vec.getVec(filename).flatten()
        classes.append(Path(filename).parent.name)
        embeddings.append(vec)

    print("✅ Knowledge Base Loaded")
    print("Classes:", set(classes))

    return classes, embeddings


# ---------------------------------------------------
# Initialize Models (Loaded Once)
# ---------------------------------------------------
print("Loading YOLO...")
yolo_model = YOLO(MODEL_PATH, task="detect")
yolo_model.model.eval()

# Prevent repeated fuse issue
yolo_model.model.fuse = lambda *args, **kwargs: yolo_model.model

print("Loading Embedding Model...")
img2vec = (
    Img2VecDino2()
    if EMBEDDING_MODEL == "dino2"
    else Img2VecResnet18()
)

print("Loading Knowledge Base...")
classes, embeddings = load_knowledge_base(img2vec)

print("Training KNN...")
model_knn = NearestNeighbors(
    metric="cosine",
    n_neighbors=N_NEIGHBORS
)

if embeddings:
    print("Training KNN...")
    model_knn.fit(embeddings)
    print("✅ KNN Ready")
else:
    print("⚠ KNN skipped (No products in KB)")

print("✅ System Ready")


# ---------------------------------------------------
# Detect + Classify From Single Frame
# ---------------------------------------------------
def detect_from_frame(frame):

    global product_memory

    if not classes or not embeddings:
        print("⚠ No products in Knowledge Base")
        return {}

    temp_frame_path = "temp_frame.jpg"
    cv2.imwrite(temp_frame_path, frame)

    # ----------------------------
    # YOLO Detection
    # ----------------------------
    results = yolo_model(
        temp_frame_path,
        conf=0.20,   # slightly lower for stable detection
        save=False,
        save_crop=True
    )

    actual_save_dir = Path(results[0].save_dir)

    # ----------------------------
    # Find Crops
    # ----------------------------
    crop_search_path = os.path.join(
        actual_save_dir,
        "crops",
        "**",
        "*.jpg"
    )

    detected_imgs = glob.glob(
        crop_search_path,
        recursive=True
    )

    print(f"Detected crops this frame: {len(detected_imgs)}")

    # Current frame detections only
    current_frame_products = Counter()

    # ----------------------------
    # KNN Classification
    # ----------------------------
    for img_path in detected_imgs:

        try:
            vec = img2vec.getVec(img_path).flatten()

            dists, idx = model_knn.kneighbors([vec])

            nearest_products = [
                classes[i] for i in idx[0]
            ]

            product, _ = Counter(
                nearest_products
            ).most_common(1)[0]

            current_frame_products[product] += 1

        except Exception as e:
            print(f"Error processing crop: {e}")

    print("Current Frame Raw Detection:")
    print(dict(current_frame_products))

    # ----------------------------
    # FRAME AVERAGE / SMOOTHING
    # ----------------------------
    all_products = set(classes)

    for product in all_products:

        # create memory buffer if first time
        if product not in product_memory:
            product_memory[product] = deque(maxlen=5)

        # if product detected in this frame → append 1
        # store actual count instead of 1/0
        product_memory[product].append(
    current_frame_products.get(product, 0)
)

    # ----------------------------
    # FINAL STABLE RESULT
    # ----------------------------
    final_result = {}

    for product, history in product_memory.items():

        positive_frames = sum(history)

        print(
            f"{product} history: {list(history)} "
            f"→ positives: {positive_frames}"
        )

        # detected in at least 3 of last 5 frames
        if positive_frames >= 3:
            final_result[product] = current_frame_products.get(
                product,
                1
            )
        else:
            final_result[product] = 0

    print("Final Smoothed Result:")
    print(final_result)

    # ----------------------------
    # Cleanup crops
    # ----------------------------
    crops_folder = os.path.join(
        actual_save_dir,
        "crops"
    )

    if os.path.exists(crops_folder):
        for file in glob.glob(
            crops_folder + "/**/*.jpg",
            recursive=True
        ):
            try:
                os.remove(file)
            except:
                pass

    return final_result

# ---------------------------------------------------
# Real-Time Video Detection
# ---------------------------------------------------
def start_realtime_detection():

    print("🎥 Starting Real-Time Shelf Detection...")

    # 0 = default webcam
    cap = cv2.VideoCapture(0)

    if not cap.isOpened():
        print("❌ Cannot access camera")
        return

    frame_count = 0

    while True:
        ret, frame = cap.read()

        if not ret:
            print("❌ Failed to read frame")
            break

        frame_count += 1

        # Skip frames for performance
        if frame_count % FRAME_SKIP != 0:
            cv2.imshow("Shelf Vision - Live", frame)

            if cv2.waitKey(1) & 0xFF == ord("q"):
                break

            continue

        # ----------------------------
        # Detection + Classification
        # ----------------------------
        result = detect_from_frame(frame)

        print("Detection Result:", result)

        # ----------------------------
        # Draw Results on Frame
        # ----------------------------
        y_offset = 40

        for product, count in result.items():

            text = f"{product}: {count}"

            cv2.putText(
                frame,
                text,
                (20, y_offset),
                cv2.FONT_HERSHEY_SIMPLEX,
                0.8,
                (0, 255, 0),
                2
            )

            y_offset += 35

        # ----------------------------
        # Out-of-Stock Alerts
        # ----------------------------
        all_products = set(classes)

        for product in all_products:
            if result.get(product, 0) == 0:
                print(f"⚠ ALERT: {product} OUT OF STOCK")

        # ----------------------------
        # Show Live Window
        # ----------------------------
        cv2.imshow(
            "Shelf Vision - Live",
            frame
        )

        # Press Q to quit
        if cv2.waitKey(1) & 0xFF == ord("q"):
            break

    cap.release()
    cv2.destroyAllWindows()


# ---------------------------------------------------
# Main
# ---------------------------------------------------
if __name__ == "__main__":

    start_realtime_detection()