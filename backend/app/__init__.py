from flask import Flask, jsonify
from flask_cors import CORS
from .models import db, Apartment
from .routes.auth import auth_bp


def create_app():
    app = Flask(__name__)

    # Configuration
    app.config["SECRET_KEY"] = "kubo-dev-secret-change-in-prod"
    app.config["SQLALCHEMY_DATABASE_URI"] = "sqlite:///kubo.db"
    app.config["SQLALCHEMY_TRACK_MODIFICATIONS"] = False

    # Allow React dev server to talk to Flask
    CORS(app, resources={r"/*": {"origins": "http://localhost:5173"}})

    # Initialize SQLite with Flask
    db.init_app(app)

    # Register Blueprints
    app.register_blueprint(auth_bp)

    @app.route("/health", methods=["GET"])
    def health_check():
        return jsonify({"status": "ok", "app": "Kubo API", "phase": 1}), 200
    
    @app.route("/apartment/demo", methods=["GET"])
    def get_demo_apartment():
        apt = Apartment.query.first()
        if not apt:
            return jsonify({"error": "No apartment found. Run python seed.py first."}), 404

        data = apt.to_dict()
        data["members"] = [member.to_dict() for member in apt.members]
        return jsonify(data), 200

    with app.app_context():
        db.create_all()

    return app