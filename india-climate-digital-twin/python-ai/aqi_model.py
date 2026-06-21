import numpy as np
import pandas as pd
from sklearn.ensemble import RandomForestRegressor
from sklearn.model_selection import train_test_split
import joblib
import os

MODEL_PATH = os.path.join(os.path.dirname(__file__), 'models')

class AQIPredictor:
    def __init__(self):
        self.model = None
        os.makedirs(MODEL_PATH, exist_ok=True)
        self.model_path = os.path.join(MODEL_PATH, 'aqi_model.pkl')

    def _generate_synthetic_data(self, n_samples=1000):
        np.random.seed(42)
        data = {
            'month': np.random.randint(1, 13, n_samples),
            'temperature': np.random.uniform(15, 35, n_samples),
            'humidity': np.random.uniform(30, 90, n_samples),
            'rainfall': np.random.uniform(0, 50, n_samples),
            'wind_speed': np.random.uniform(5, 30, n_samples),
        }
        df = pd.DataFrame(data)

        base_aqi = (
            60 +
            20 * np.sin(df['month'] * np.pi / 6) +
            1.5 * df['temperature'] -
            0.5 * df['humidity'] -
            0.8 * df['rainfall'] -
            0.3 * df['wind_speed']
        )
        df['target_aqi'] = np.maximum(0, base_aqi + np.random.normal(0, 15, n_samples))
        return df

    def train(self):
        print("Training AQI prediction model...")
        df = self._generate_synthetic_data()

        features = ['month', 'temperature', 'humidity', 'rainfall', 'wind_speed']
        X = df[features]
        y = df['target_aqi']

        X_train, X_test, y_train, y_test = train_test_split(
            X, y, test_size=0.2, random_state=42
        )

        self.model = RandomForestRegressor(
            n_estimators=100,
            max_depth=12,
            random_state=42,
            n_jobs=-1
        )
        self.model.fit(X_train, y_train)

        score = self.model.score(X_test, y_test)
        print(f"AQI model R² score: {score:.4f}")

        joblib.dump(self.model, self.model_path)
        print(f"Model saved to {self.model_path}")

        return score

    def load(self):
        if os.path.exists(self.model_path):
            self.model = joblib.load(self.model_path)
            return True
        return False

    def predict(self, temperature, humidity, rainfall, days=30):
        if self.model is None:
            if not self.load():
                self.train()

        predictions = []
        for day in range(days):
            month = ((pd.Timestamp.now().month + day - 1) % 12) + 1
            features = pd.DataFrame([[
                month,
                temperature + np.random.normal(0, 1),
                humidity + np.random.normal(0, 3),
                max(0, rainfall + np.random.normal(0, 2)),
                12 + np.random.normal(0, 4)
            ]], columns=['month', 'temperature', 'humidity', 'rainfall', 'wind_speed'])

            pred = self.model.predict(features)[0]
            predictions.append({
                'day': day + 1,
                'predicted_aqi': round(max(0, float(pred)), 1),
            })

        return predictions

    def predict_with_confidence(self, temperature, humidity, rainfall, days=30):
        predictions = self.predict(temperature, humidity, rainfall, days)

        if self.model and hasattr(self.model, 'estimators_'):
            all_preds = []
            for estimator in self.model.estimators_[:10]:
                preds = []
                for day in range(days):
                    month = ((pd.Timestamp.now().month + day - 1) % 12) + 1
                    features = pd.DataFrame([[
                        month,
                        temperature + np.random.normal(0, 1),
                        humidity + np.random.normal(0, 3),
                        max(0, rainfall + np.random.normal(0, 2)),
                        12 + np.random.normal(0, 4)
                    ]], columns=['month', 'temperature', 'humidity', 'rainfall', 'wind_speed'])
                    p = estimator.predict(features)[0]
                    preds.append(p)
                all_preds.append(preds)

            all_preds = np.array(all_preds)
            uncertainties = np.std(all_preds, axis=0)
            avg_uncertainty = float(np.mean(uncertainties))
            confidence = max(0, min(1, 1 - (avg_uncertainty / 50)))
        else:
            confidence = 0.75

        return {
            'predictions': predictions,
            'confidence': round(confidence, 3),
            'model_used': 'random_forest_regression'
        }


if __name__ == '__main__':
    predictor = AQIPredictor()
    predictor.train()
    result = predictor.predict_with_confidence(28.5, 65.0, 15.0, 10)
    print(result)
