import xml.etree.ElementTree as ET
import urllib.request
import urllib.error
from flask import Flask, render_template, jsonify

app = Flask(__name__)

FEED_URL = "https://docs.cloud.google.com/feeds/bigquery-release-notes.xml"

def fetch_and_parse_feed():
    try:
        # Fetch the RSS feed
        req = urllib.request.Request(
            FEED_URL, 
            headers={'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'}
        )
        with urllib.request.urlopen(req, timeout=10) as response:
            xml_data = response.read()
        
        # Parse the Atom feed
        root = ET.fromstring(xml_data)
        
        # Atom Namespace
        ns = {'atom': 'http://www.w3.org/2005/Atom'}
        
        entries = []
        for entry_node in root.findall('atom:entry', ns):
            title_node = entry_node.find('atom:title', ns)
            title = title_node.text if title_node is not None else "Release"
            
            id_node = entry_node.find('atom:id', ns)
            entry_id = id_node.text if id_node is not None else ""
            
            updated_node = entry_node.find('atom:updated', ns)
            updated = updated_node.text if updated_node is not None else ""
            
            content_node = entry_node.find('atom:content', ns)
            content = content_node.text if content_node is not None else ""
            
            link_node = entry_node.find('atom:link', ns)
            link = ""
            if link_node is not None:
                link = link_node.attrib.get('href', '')
            
            entries.append({
                'title': title,
                'id': entry_id,
                'updated': updated,
                'content': content,
                'link': link
            })
            
        return {
            'success': True,
            'entries': entries
        }
    except urllib.error.URLError as e:
        return {
            'success': False,
            'error': f"Network or URL error: {str(e)}"
        }
    except ET.ParseError as e:
        return {
            'success': False,
            'error': f"Failed to parse XML feed: {str(e)}"
        }
    except Exception as e:
        return {
            'success': False,
            'error': f"An unexpected error occurred: {str(e)}"
        }

@app.route('/')
def index():
    return render_template('index.html')

@app.route('/api/notes')
def get_notes():
    result = fetch_and_parse_feed()
    return jsonify(result)

if __name__ == '__main__':
    app.run(debug=True, port=5000)
