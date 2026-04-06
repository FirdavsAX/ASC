# SentinelAI Security Camera App

## What this app is

SentinelAI is a browser-based smart camera security demo built with React, Vite, and TensorFlow.js. It uses a live webcam feed and the COCO-SSD object detection model to detect common objects in real time.

## What it does

- Loads a TensorFlow COCO-SSD model in the browser
- Captures video from your webcam
- Runs object detection on each frame
- Draws bounding boxes and labels for detected objects
- Displays performance metrics and detection statistics
- Supports simulated adversarial attacks against the detection model
- Includes a benchmark mode to compare detection performance under attack

## How it works

1. The app loads the selected detection model (`mobilenet_v2` by default).
2. When you start the system, the browser requests camera permission.
3. The live video stream is shown, and an offscreen canvas captures video frames.
4. Every 150ms the app runs the COCO-SSD detector on the current frame.
5. Detected objects are rendered as boxes on top of the video.
6. If adversarial attack mode is enabled, the app adds perturbations to the frame before detection, simulating how attacks can affect results.
7. Metrics such as FPS, average confidence, and detection count are shown on the dashboard.

## What the user should do

1. Open the app in a supported browser.
2. Allow camera access when prompted.
3. Wait for the model to finish loading.
4. Click the start button to activate the webcam and begin detections.
5. Use the controls to:
   - toggle attack mode on or off
   - choose an adversarial attack type
   - adjust attack intensity
   - run a benchmark comparison
6. Watch the camera view and detection overlays to see how objects are identified.
7. Review the dashboard for system metrics and detection data.

## Controls and options

- **Start / Stop System**: Turns the webcam detection loop on or off.
- **Attack Mode**: When enabled, the app overlays adversarial noise on the input before detection.
- **Intensity**: Controls how strong the adversarial effect is.
- **Benchmark**: Runs a test sequence to compare model behavior with and without the adversarial attack.
- **Model Selection**: Allows switching between supported COCO-SSD base models.

## Attack modes included

The app can simulate different adversarial perturbations against the detection model.

- **FGSM**: Fast Gradient Sign Method-style noise.
- **Patch**: Region-based visual disruption.
- **Noise**: Random pixel noise.
- **PGD**: Iterative perturbation method.
- **CW**: Carlini-Wagner inspired overlay.

## Dashboard information

- **FPS**: How many frames per second the app is processing.
- **Detection Count**: Number of objects detected in the current frame.
- **Average Confidence**: Mean confidence score of detected objects.
- **Benchmark Results**: Stores performance data from benchmark runs.

## Notes for users

- The app runs fully in the browser; no external server is required.
- Camera access is mandatory for live detection.
- Model loading may take a few seconds depending on network and device performance.
- Adversarial mode is for demonstration and testing; it shows how noise can influence detection.

## How to run the app locally

From the project root:

```bash
npm install
npm run dev
```

Then open the Vite URL shown in the terminal.

## Troubleshooting

- If the camera does not start, check browser permissions.
- If the model does not load, reload the page and try again.
- If the page is blank, make sure the app is running with `npm run dev`.

## Useful files

- `src/App.jsx` — main application logic and detection loop
- `src/components/CameraControls.jsx` — attack controls and benchmark button
- `src/components/ModelSelector.jsx` — model selection UI
- `src/components/Dashboard.jsx` — metrics and detection summary
- `src/utils/adversarialUtils.js` — adversarial perturbation helpers
- `src/hooks/useBenchmark.js` — benchmark result collection
