import base64
import os

def create_small_svg(png_path, svg_path):
    if not os.path.exists(png_path):
        print(f"Error: {png_path} not found")
        return
    
    with open(png_path, "rb") as f:
        encoded = base64.b64encode(f.read()).decode("utf-8")
    
    svg_content = f'<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96" viewBox="0 0 96 96"><image width="96" height="96" href="data:image/png;base64,{encoded}"/></svg>'
    
    with open(svg_path, "w") as f:
        f.write(svg_content)
    
    print(f"Created {svg_path} (Size: {os.path.getsize(svg_path)/1024:.2f}KB)")

if __name__ == "__main__":
    create_small_svg("client/public/favicon-96x96.png", "client/public/favicon.svg")
