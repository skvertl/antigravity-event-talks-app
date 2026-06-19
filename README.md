# 🚀 BigQuery Release Notes Explorer & Twitter Sharer

A premium, interactive web application built with **Python Flask** and a **Vanilla Frontend (HTML/CSS/JS)**. This explorer fetches the official Google Cloud BigQuery release notes XML feed, dynamically parses its updates, and categorizes them. It provides multiple ways to select and compile updates to post on Twitter/X, featuring a live, interactive X post preview card.

---

## ✨ Features

- **🔄 Real-Time Feed Fetching**: Fetches the official Google Cloud BigQuery Atom RSS feed with one-click refresh and loading states.
- **🏷️ Automated Category Grouping**: Automatically parses HTML content from the feed to group updates under styled tags: `Features`, `Changes`, `Deprecations`, and `Other`.
- **🔍 Instant Filter & Search**: Search updates in real-time by text keywords or toggle specific category tabs.
- **🐦 Multi-Select Tweet Composer**: Click checkboxes next to individual bullet points to automatically compile a single, unified tweet draft in the slide-up drawer.
- **✨ Live X/Twitter Preview Mockup**: A pixel-perfect preview of how the tweet will render on X, converting hashtags, handles, and URLs in real-time alongside a Google Cloud BigQuery card template.
- **🖱️ Text Highlight Sharing**: Select any custom text string within a release note card to trigger a floating **"Tweet Selection"** popover.
- **📋 Copy to Clipboard**: A quick action button on each card header to copy the full release in clear plain-text bullet formats.
- **📄 Export to CSV**: Instantly downloads a formatted CSV file containing the currently visible filtered and searched updates.

---

## 🛠️ Project Structure

```
bigquery_release_notes/
├── app.py                  # Python Flask server & XML parsing engine
├── .gitignore              # Git ignore configuration
├── templates/
│   └── index.html          # App layout structure (Semantic HTML5)
└── static/
    ├── css/
    │   └── style.css       # Aesthetics (Glassmorphic dark mode, transitions)
    └── js/
        └── main.js         # DOM interaction, live preview logic, selections
```

---

## 🚀 Quick Start

### 📋 Prerequisites
- Python 3.x
- `pip` package manager

### ⚙️ Installation
1. Clone this repository:
   ```bash
   git clone https://github.com/skvertl/antigravity-event-talks-app.git
   cd antigravity-event-talks-app
   ```
2. Set up and activate a virtual environment:
   ```bash
   python -m venv .venv
   # Windows:
   .venv\Scripts\activate
   # macOS/Linux:
   source .venv/bin/activate
   ```
3. Install the dependencies:
   ```bash
   pip install flask requests
   ```

### 🏃 Running the App
1. Start the Flask server:
   ```bash
   python app.py
   ```
2. Open your browser and navigate to:
   ```
   http://127.0.0.1:5000
   ```

---

## 🎨 Visual Design Choices

- **Theme**: Deep slate base (`#090d16`) with modern purple-to-blue neon glow borders.
- **Glassmorphism**: Cards and drawers leverage semi-transparent backgrounds (`rgba(30, 41, 59, 0.45)`) and backdrop blur effects (`12px`) for a premium layout feel.
- **Micro-Animations**: Hover scale transformations, custom checkbox ripples, and rotating refresh loading animations.
