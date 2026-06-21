import numpy as np
import pandas as pd
from sklearn.ensemble import RandomForestRegressor
from sklearn.model_selection import train_test_split
import joblib
import os

MODEL_PATH = os.path.join(os.path.dirname(__file__), 'models')

class TemperaturePredictor:
    def __init__(self):
        self.model = None
        os.makedirs(MODEL_PATH, exist_ok=True)
        self.model_path = os.path.join(MODEL_PATH, 'temperature_model.pkl')

    def _generate_synthetic_data(self, n_samples=1000):
        np.random.seed(42)
        data = {
            'month': np.random.randint(1, 13, n_samples),
            'historical_temp': np.random.uniform(15, 35, n_samples),
            'rainfall': np.random.uniform(0, 50, n_samples),
            'humidity': np.random.uniform(30, 90, n_samples),
            'pressure': np.random.uniform(990, 1020, n_samples),
        }
        df = pd.DataFrame(data)

        df['target_temp'] = (
            df['historical_temp'] +
            0.3 * np.sin(df['month'] * np.pi / 6) +
            0.02 * df['rainfall'] -
            0.05 * df['humidity'] +
            np.random.normal(0, 1.5, n_samples)
        )
        return df

    def train(self):
        print("Training temperature prediction model...")
        df = self._generate_synthetic_data()

        features = ['month', 'historical_temp', 'rainfall', 'humidity', 'pressure']
        X = df[features]
        y = df['target_temp']

        X_train, X_test, y_train, y_test = train_test_split(
            X, y, test_size=0.2, random_state=42
        )

        self.model = RandomForestRegressor(
            n_estimators=100,
            max_depth=15,
            random_state=42,
            n_jobs=-1
        )
        self.model.fit(X_train, y_train)

        score = self.model.score(X_test, y_test)
        print(f"Temperature model R² score: {score:.4f}")

        joblib.dump(self.model, self.model_path)
        print(f"Model saved to {self.model_path}")

        return score

    def load(self):
        if os.path.exists(self.model_path):
            self.model = joblib.load(self.model_path)
            return True
        return False

    def predict(self, historical_temp, rainfall, humidity, days=30):
        if self.model is None:
            if not self.load():
                self.train()

        predictions = []
        current_temp = historical_temp

        for day in range(days):
            month = ((pd.Timestamp.now().month + day - 1) % 12) + 1
            features = pd.DataFrame([[
                month,
                current_temp,
                rainfall + np.random.normal(0, 2),
                humidity + np.random.normal(0, 3),
                1010 + np.random.normal(0, 5)
            ]], columns=['month', 'historical_temp', 'rainfall', 'humidity', 'pressure'])

            pred = self.model.predict(features)[0]
            predictions.append({
                'day': day + 1,
                'predicted_temperature': round(float(pred), 2),
            })
            current_temp = pred

        return predictions

    def predict_with_confidence(self, historical_temp, rainfall, humidity, days=30):
        predictions = self.predict(historical_temp, rainfall, humidity, days)

        if self.model and hasattr(self.model, 'estimators_'):
            all_preds = []
            for estimator in self.model.estimators_[:10]:
                current_temp = historical_temp
                preds = []
                for day in range(days):
                    month = ((pd.Timestamp.now().month + day - 1) % 12) + 1
                    features = pd.DataFrame([[
                        month, current_temp,
                        rainfall + np.random.normal(0, 2),
                        humidity + np.random.normal(0, 3),
                        1010 + np.random.normal(0, 5)
                    ]], columns=['month', 'historical_temp', 'rainfall', 'humidity', 'pressure'])
                    p = estimator.predict(features)[0]
                    preds.append(p)
                    current_temp = p
                all_preds.append(preds)

            all_preds = np.array(all_preds)
            uncertainties = np.std(all_preds, axis=0)
            avg_uncertainty = float(np.mean(uncertainties))
            confidence = max(0, min(1, 1 - (avg_uncertainty / 10)))
        else:
            confidence = 0.85

        return {
            'predictions': predictions,
            'confidence': round(confidence, 3),
            'model_used': 'random_forest_regression'
        }


if __name__ == '__main__':
    predictor = TemperaturePredictor()
    predictor.train()
    result = predictor.predict_with_confidence(28.5, 15.0, 65.0, 10)
    print(result)
