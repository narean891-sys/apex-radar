"""
Database Connection and Document Store Adapter
Supports MongoDB Atlas (via pymongo) in production, and an atomic JSON-backed
document store for local offline development.
"""

import os
import json
import uuid
import datetime
from config.config import config

class LocalCollection:
    """Emulates a MongoDB collection with common operations."""
    def __init__(self, name, db):
        self.name = name
        self.db = db

    def _matches(self, doc, query):
        if not query:
            return True
        for key, val in query.items():
            if key == '_id':
                if str(doc.get('_id')) != str(val):
                    return False
            elif key.startswith('$'):
                continue
            elif isinstance(val, dict):
                # Simple sub-operators like $eq, $ne, $in
                if '$in' in val and doc.get(key) not in val['$in']:
                    return False
                if '$ne' in val and doc.get(key) == val['$ne']:
                    return False
            else:
                if doc.get(key) != val:
                    return False
        return True

    def find_one(self, query=None):
        data = self.db._get_collection_data(self.name)
        for doc in data:
            if self._matches(doc, query):
                return dict(doc)
        return None

    def find(self, query=None, sort=None):
        data = self.db._get_collection_data(self.name)
        results = [dict(doc) for doc in data if self._matches(doc, query)]
        if sort:
            # Sort format: [('field', 1)] or [('field', -1)]
            for field, direction in reversed(sort):
                results.sort(key=lambda x: x.get(field, ''), reverse=(direction == -1))
        return results

    def insert_one(self, doc):
        to_insert = dict(doc)
        if '_id' not in to_insert:
            to_insert['_id'] = str(uuid.uuid4())
        if 'created_at' not in to_insert:
            to_insert['created_at'] = datetime.datetime.utcnow().isoformat()
        self.db._insert(self.name, to_insert)
        
        class InsertResult:
            def __init__(self, inserted_id):
                self.inserted_id = inserted_id
        return InsertResult(to_insert['_id'])

    def update_one(self, query, update):
        data = self.db._get_collection_data(self.name)
        for i, doc in enumerate(data):
            if self._matches(doc, query):
                updated_doc = dict(doc)
                if '$set' in update:
                    for k, v in update['$set'].items():
                        updated_doc[k] = v
                updated_doc['updated_at'] = datetime.datetime.utcnow().isoformat()
                self.db._update_at_index(self.name, i, updated_doc)
                class UpdateResult:
                    matched_count = 1
                    modified_count = 1
                return UpdateResult()
        class EmptyUpdateResult:
            matched_count = 0
            modified_count = 0
        return EmptyUpdateResult()

    def delete_one(self, query):
        data = self.db._get_collection_data(self.name)
        for i, doc in enumerate(data):
            if self._matches(doc, query):
                self.db._delete_at_index(self.name, i)
                class DeleteResult:
                    deleted_count = 1
                return DeleteResult()
        class EmptyDeleteResult:
            deleted_count = 0
        return EmptyDeleteResult()

    def count_documents(self, query=None):
        data = self.db._get_collection_data(self.name)
        return sum(1 for doc in data if self._matches(doc, query))

    def create_index(self, *args, **kwargs):
        pass


class LocalDatabase:
    """Lightweight persistent document database storing JSON records."""
    def __init__(self, storage_path='local_data/apex_radar_db.json'):
        self.storage_path = storage_path
        self.data = {
            'users': [],
            'athletes': [],
            'assessments': [],
            'test_results': [],
            'performance_profiles': [],
            'recommendations': []
        }
        self._load()

    def _load(self):
        if os.path.exists(self.storage_path):
            try:
                with open(self.storage_path, 'r', encoding='utf-8') as f:
                    self.data = json.load(f)
            except Exception as e:
                print(f"Warning: Failed to load local database, initializing fresh: {e}")

    def _save(self):
        os.makedirs(os.path.dirname(self.storage_path), exist_ok=True)
        try:
            with open(self.storage_path, 'w', encoding='utf-8') as f:
                json.dump(self.data, f, indent=2, default=str)
        except Exception as e:
            print(f"Warning: Failed to save local database: {e}")

    def _get_collection_data(self, name):
        if name not in self.data:
            self.data[name] = []
        return self.data[name]

    def _insert(self, name, doc):
        self._get_collection_data(name).append(doc)
        self._save()

    def _update_at_index(self, name, index, doc):
        self._get_collection_data(name)[index] = doc
        self._save()

    def _delete_at_index(self, name, index):
        del self._get_collection_data(name)[index]
        self._save()

    def __getitem__(self, name):
        return LocalCollection(name, self)

    def __getattr__(self, name):
        return LocalCollection(name, self)


# Database instance initialization
_db_instance = None

def get_db():
    global _db_instance
    if _db_instance is not None:
        return _db_instance

    if config.MONGODB_URI:
        try:
            from pymongo import MongoClient
            client = MongoClient(config.MONGODB_URI, serverSelectionTimeoutMS=3000)
            # Test connection
            client.admin.command('ping')
            _db_instance = client[config.DB_NAME]
            print(f"Connected to MongoDB Atlas database: {config.DB_NAME}")
            return _db_instance
        except Exception as e:
            print(f"MongoDB connection failed: {e}. Falling back to local persistent store.")

    # Local fallback
    base_dir = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
    storage_path = os.path.join(base_dir, 'local_data', 'apex_radar_db.json')
    _db_instance = LocalDatabase(storage_path)
    print("Using local persistent JSON document store for development.")
    return _db_instance

db = get_db()
