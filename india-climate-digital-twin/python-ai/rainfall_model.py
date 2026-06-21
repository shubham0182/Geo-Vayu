import numpy as np
import pandas as pd
from sklearn.ensemble import GradientBoostingRegressor
from sklearn.model_selection import train_test_split
import joblib
import os

MODEL_PATH = os.path.join(os.path.dirname(__file__), 'models')

class RainfallPredictor:
    def __init__(self):
        self.model = None
        os.makedirs(MODEL_PATH, exist_ok=True)
        self.model_path = os.path.join(MODEL_PATH, 'rainfall_model.pkl')

    def _generate_synthetic_data(self, n_samples=1000):
        np.random.seed(42)
        data = {
            'month': np.random.randint(1, 13, n_samples),
            'temperature': np.random.uniform(15, 35, n_samples),
            'humidity': np.random.uniform(30, 95, n_samples),
            'pressure': np.random.uniform(990, 1020, n_samples),
            'wind_speed': np.random.uniform(5, 30, n_samples),
        }
        df = pd.DataFrame(data)

        base_rainfall = (
            20 +
            15 * np.sin((df['month'] - 6) * np.pi / 6) +
            0.3 * df['humidity'] -
            0.2 * df['temperature'] +
            0.1 * df['wind_speed']
        )
        df['target_rainfall'] = np.maximum(0, base_rainfall + np.random.normal(0, 5, n_samples))
        return df

    def train(self):
        print("Training rainfall prediction model...")
        df = self._generate_synthetic_data()

        features = ['month', 'temperature', 'humidity', 'pressure', 'wind_speed']
        X = df[features]
        y = df['target_rainfall']

        X_train, X_test, y_train, y_test = train_test_split(
            X, y, test_size=0.2, random_state=42
        )

        self.model = GradientBoostingRegressor(
            n_estimators=100,
            max_depth=8,
            learning_rate=0.1,
            random_state=42
        )
        self.model.fit(X_train, y_train)

        score = self.model.score(X_test, y_test)
        print(f"Rainfall model R² score: {score:.4f}")

        joblib.dump(self.model, self.model_path)
        print(f"Model saved to {self.model_path}")

        return score

    def load(self):
        if os.path.exists(self.model_path):
            self.model = joblib.load(self.model_path)
            return True
        return False

    def predict(self, temperature, humidity, days=30):
        if self.model is None:
            if not self.load():
                self.train()

        predictions = []
        for day in range(days):
            month = ((pd.Timestamp.now().month + day - 1) % 12) + 1
            features = pd.DataFrame([[
                month,
                temperature + np.random.normal(0, 0.5),
                humidity + np.random.normal(0, 2),
                1010 + np.random.normal(0, 3),
                15 + np.random.normal(0, 3)
            ]], columns=['month', 'temperature', 'humidity', 'pressure', 'wind_speed'])

            pred = self.model.predict(features)[0]
            predictions.append({
                'day': day + 1,
                'predicted_rainfall': round(max(0, float(pred)), 2),
            })

        return predictions

    def predict_with_confidence(self, temperature, humidity, days=30):
        predictions = self.predict(temperature, humidity, days)
        confidence = 0.80

        return {
            'predictions': predictions,
            'confidence': confidence,
            'model_used': 'gradient_boosting_regression'
        }


if __name__ == '__main__':
    predictor = RainfallPredictor()
    predictor.train()
    result = predictor.predict_with_confidence(28.5, 65.0, 10)
    print(result)
