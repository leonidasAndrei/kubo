from flask import Flask, jsonify
from flask_cors import CORS
from .models import db, Apartment
from .routes.auth import auth_bp
from .routes.bulletin import bulletin_bp
from .routes.user import user_bp
from .routes.admin import admin_bp
from .routes.rent import rent_bp
from .routes.chores import chores_bp
from .routes.treasury import treasury_bp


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
    app.register_blueprint(bulletin_bp)
    app.register_blueprint(user_bp)
    app.register_blueprint(admin_bp)
    app.register_blueprint(rent_bp)
    app.register_blueprint(chores_bp)
    app.register_blueprint(treasury_bp)

    @app.route("/health", methods=["GET"])
    def health_check():
        return jsonify({"status": "ok", "app": "Kubo API", "phase": 1}), 200

    with app.app_context():
        db.create_all()

    return app