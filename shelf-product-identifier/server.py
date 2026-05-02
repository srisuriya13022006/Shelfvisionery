import os
from flask import Flask, request, jsonify
from werkzeug.utils import secure_filename
from flask_cors import CORS
from main import detect_from_frame
app = Flask(__name__)
CORS(app)
# Base Knowledge Base Path
DATA_PATH = "data"
KB_PATH = os.path.join(DATA_PATH, "knowledge_base", "crops", "object")

# Allowed image extensions
ALLOWED_EXTENSIONS = {"png", "jpg", "jpeg"}




def allowed_file(filename):
    return "." in filename and filename.rsplit(".", 1)[1].lower() in ALLOWED_EXTENSIONS


# -----------------------------------
# Health Check
# -----------------------------------
@app.route("/", methods=["GET"])
def home():
    return jsonify({
        "message": "Shelf Vision API Running"
    })

# -----------------------------------
# Add New Product
# -----------------------------------
@app.route("/add-product", methods=["POST"])
def add_product():

    if "product_name" not in request.form:
        return jsonify({"error": "product_name missing"}), 400

    product_name = request.form["product_name"].strip()

    if not product_name:
        return jsonify({"error": "Invalid product name"}), 400

    product_folder = os.path.join(KB_PATH, product_name)

    os.makedirs(product_folder, exist_ok=True)

    files = request.files.getlist("images")

    if not files:
        return jsonify({"error": "No images uploaded"}), 400

    saved_files = []

    for file in files:

        if file and allowed_file(file.filename):

            filename = secure_filename(file.filename)

            save_path = os.path.join(product_folder, filename)

            file.save(save_path)

            saved_files.append(filename)

    return jsonify({
        "message": "Product added successfully",
        "product_name": product_name,
        "images_saved": saved_files
    })


# -----------------------------------
# List Products
# -----------------------------------
@app.route("/products", methods=["GET"])
def list_products():

    products = []

    if os.path.exists(KB_PATH):
        products = os.listdir(KB_PATH)

    return jsonify({
        "products": products
    })


# -----------------------------------
# Reload Knowledge Base (Future Use)
# -----------------------------------
@app.route("/reload-kb", methods=["POST"])
def reload_kb():

    # Later we connect this to main detection process
    return jsonify({
        "message": "Knowledge base reload triggered"
    })


@app.route("/detect", methods=["GET"])
def detect_shelf():

    from main import detect_from_image

    result = detect_from_image("test_shelf.jpg")

    return jsonify(result)


from main import detect_from_frame
import cv2


@app.route("/detect-frame", methods=["POST"])
def detect_frame():

    if "frame" not in request.files:
        return jsonify({
            "error": "No frame uploaded"
        }), 400

    file = request.files["frame"]

    temp_path = "temp_uploaded_frame.jpg"
    file.save(temp_path)

    # Read image using OpenCV
    frame = cv2.imread(temp_path)

    if frame is None:
        return jsonify({
            "error": "Failed to read uploaded frame"
        }), 400

    # Correct function call
    result = detect_from_frame(frame)

    return jsonify(result)

    if "frame" not in request.files:
        return jsonify({
            "error": "No frame uploaded"
        }), 400

    file = request.files["frame"]

    # temporary save
    temp_path = "temp_uploaded_frame.jpg"
    file.save(temp_path)

    # run detection
    result = detect_from_image(temp_path)

    return jsonify(result)


if __name__ == "__main__":
    app.run(host="0.0.0.0", port=5000, debug=True)