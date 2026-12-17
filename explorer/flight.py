"""Render the Vani flyover from the same cached Mapzen Terrarium DEM as tools/relief.py.

Run with Python, NumPy, SciPy, Pillow, Mesa EGL/OpenGL and FFmpeg. The renderer is
headless and needs no GPU, browser, network or audio. Coordinates are local
Mercator kilometers at Vani's latitude, with 1.65x vertical exaggeration.
Land materials, atmosphere and lighting are illustrative. No imagery is used.
Elevation attribution: https://github.com/tilezen/joerd/blob/master/docs/attribution.md
"""

import argparse
import ctypes as C
import math
import subprocess
from pathlib import Path
from shutil import copyfile
from tempfile import TemporaryDirectory

import numpy as np
from PIL import Image
from scipy.ndimage import map_coordinates

ROOT = Path(__file__).resolve().parents[1]
VANI = (42.5, 42.09)  # Rounded site coordinate in public/profiles.json.
VERTICAL_SCALE = 1.65
SUN = np.array((-0.81, 0.53, 0.25), dtype="f4")
SUN /= np.linalg.norm(SUN)
FPS = 24
DURATION = 13
WIDTH, HEIGHT = 1280, 720

VERTEX = """
#version 330
layout(location=0) in vec3 point;
layout(location=1) in vec3 normal;
layout(location=2) in float shadow;
uniform mat4 viewProjection;
out vec3 world, slope;
out float shelter;
void main() {
    world = point;
    slope = normal;
    shelter = shadow;
    gl_Position = viewProjection * vec4(point, 1.0);
}
"""

PALETTE = """
uniform vec3 sun, eye;
float hash(vec2 p) {
    return fract(sin(dot(mod(p, 901.0), vec2(127.1, 311.7))) * 43758.5453);
}
float noise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f = f*f*(3.0-2.0*f);
    return mix(mix(hash(i), hash(i+vec2(1,0)), f.x),
               mix(hash(i+vec2(0,1)), hash(i+vec2(1,1)), f.x), f.y);
}
vec3 skyColor(vec3 ray) {
    float altitude = max(ray.z, 0.0);
    float glow = .20 + .80*pow(max(dot(ray, sun), 0.0), 2.8);
    vec3 horizon = mix(vec3(.57,.665,.682), vec3(.91,.70,.48), glow);
    vec3 zenith = vec3(.15,.295,.391);
    return mix(horizon, zenith, 1.0-exp(-altitude*2.7));
}
"""

TERRAIN = (
    """
#version 330
"""
    + PALETTE
    + """
in vec3 world, slope;
in float shelter;
out vec4 color;
void main() {
    vec3 offset = world - eye;
    float distanceKm = length(offset);
    vec3 ray = offset / distanceKm;
    vec3 n = normalize(slope);
    float bounce = sqrt(max(n.z, 0.0));
    float light = max(dot(n, sun), 0.0) * (1.0-.91*shelter);
    float grain = .78 + .29*noise(world.xy*1.25) + .11*noise(world.xy*7.0)
                + .06*noise(world.xy*29.0);
    float valley = 1.0-smoothstep(.04,.44,world.z);
    float rock = smoothstep(.7,3.8,world.z) * (.8+.2*grain);
    vec3 cool = mix(vec3(.072,.144,.151), vec3(.187,.224,.232), rock);
    vec3 warm = mix(vec3(.91,.55,.245), vec3(.83,.64,.43), rock);
    cool = mix(cool, vec3(.147,.215,.187), valley*.76);
    warm = mix(warm, vec3(.57,.55,.31), valley*.74);
    vec3 rgb = cool * (.7+.33*bounce) * grain + warm * pow(light,.83) * grain;

    // Thin near-ground mist plus a slower falloff for high ridges.
    float air = .0069 + .0084*exp(-max(world.z,0.0)*.62);
    float haze = 1.0-exp(-distanceKm*air);
    vec3 mist = skyColor(vec3(ray.xy, max(ray.z,0.0))) * vec3(.89,.94,.97);
    rgb = mix(rgb, mist, haze);
    rgb = mix(rgb, skyColor(vec3(ray.xy, 0.0)), smoothstep(97.0,155.0,distanceKm));
    color = vec4(rgb, 1.0);
}
"""
)

SCREEN = """
#version 330
out vec2 uv;
void main() {
    uv = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2) * 2.0 - 1.0;
    gl_Position = vec4(uv, 0, 1);
}
"""

SKY = (
    """
#version 330
"""
    + PALETTE
    + """
in vec2 uv;
uniform vec3 forward, right, up;
uniform vec2 lens;
out vec4 color;
void main() {
    vec3 ray = normalize(forward + uv.x*right*lens.x + uv.y*up*lens.y);
    vec3 rgb = skyColor(ray);
    vec2 wisps = ray.xy/(max(ray.z, 0.0)+.20) * vec2(2.1,7.0);
    float clouds = noise(wisps) * .68 + noise(wisps*2.06) * .32;
    float cloud = smoothstep(.55,.79,clouds) * smoothstep(.014,.22,ray.z);
    rgb += vec3(.075,.070,.062)*cloud;
    // Keep sky and distant terrain free of visible 8-bit gradient bands.
    rgb += (hash(gl_FragCoord.xy)-.5) / 255.0;
    color = vec4(rgb, 1.0);
}
"""
)


def terrain():
    tiles = []
    for y in range(91, 99):
        row = []
        for x in range(154, 164):
            with Image.open(ROOT / ".cache" / f"{x}-{y}.png") as tile:
                rgb = np.asarray(tile.convert("RGB"), dtype="f4")
            row.append(rgb[..., 0] * 256 + rgb[..., 1] + rgb[..., 2] / 256 - 32768)
        tiles.append(np.hstack(row))
    height = np.maximum(0, np.vstack(tiles)) * (VERTICAL_SCALE / 1000)
    lon, lat = VANI
    center_x = (lon / 360 + 0.5) * 65536 - 154 * 256
    center_y = (
        0.5 - math.asinh(math.tan(math.radians(lat))) / math.tau
    ) * 65536 - 91 * 256
    km_per_pixel = 40075.0167 * math.cos(math.radians(lat)) / 65536
    east = (np.arange(height.shape[1]) + 0.5 - center_x) * km_per_pixel
    north = (center_y - np.arange(height.shape[0]) - 0.5) * km_per_pixel
    # Keep every original sample in the near field and extend past visible fog.
    cols = np.flatnonzero((-175 < east) & (east < 190))
    rows = np.flatnonzero((-110 < north) & (north < 180))
    selection = np.ix_(rows, cols)
    elevation = height[selection]
    dx = np.gradient(elevation, km_per_pixel, axis=1)
    dy = np.gradient(elevation, -km_per_pixel, axis=0)
    origin_y, origin_x = int(rows[0]), int(cols[0])
    ny, nx = elevation.shape
    blocker = np.zeros_like(elevation)
    # Estimate terrain shadows in the direction of the same low sun as the shader.
    for step in np.arange(1, 70):
        x = round(SUN[0] * step)
        y = round(-SUN[1] * step)
        distant = height[
            origin_y + y : origin_y + y + ny, origin_x + x : origin_x + x + nx
        ]
        ray_height = elevation + step * km_per_pixel * SUN[2]
        np.maximum(blocker, distant - ray_height, out=blocker)
    shadow = np.clip(blocker / 0.22, 0, 1)
    east, north = east[cols], north[rows]
    coarse = mesh_vertices(
        east[::2],
        north[::2],
        elevation[::2, ::2],
        dx[::2, ::2],
        dy[::2, ::2],
        shadow[::2, ::2],
    )
    near_x = np.flatnonzero((-42 < east[::2]) & (east[::2] < 30))
    near_y = np.flatnonzero((-46 < north[::2]) & (north[::2] < 25))
    left, right = int(near_x[0]), int(near_x[-1])
    top, bottom = int(near_y[0]), int(near_y[-1])
    detail = 6  # Six intervals per coarse cell, sampled from the original raster.
    x = np.linspace(left, right, (right - left) * detail + 1) * 2
    y = np.linspace(top, bottom, (bottom - top) * detail + 1) * 2
    mx, my = np.meshgrid(x, y)
    coordinates = np.stack((my, mx))
    fine_height = map_coordinates(elevation, coordinates, order=3)
    fine_shadow = map_coordinates(shadow, coordinates, order=1)
    # Match the coarse mesh's straight edges to keep the surface watertight.
    sample_x = np.arange(left, right + 1)
    sample_y = np.arange(top, bottom + 1)
    fine_height[0] = np.interp(x / 2, sample_x, coarse[top, sample_x, 2])
    fine_height[-1] = np.interp(x / 2, sample_x, coarse[bottom, sample_x, 2])
    fine_height[:, 0] = np.interp(y / 2, sample_y, coarse[sample_y, left, 2])
    fine_height[:, -1] = np.interp(y / 2, sample_y, coarse[sample_y, right, 2])
    step = 2 * km_per_pixel / detail
    fine = mesh_vertices(
        east[0] + x * km_per_pixel,
        north[0] - y * km_per_pixel,
        fine_height,
        np.gradient(fine_height, step, axis=1),
        np.gradient(fine_height, -step, axis=0),
        fine_shadow,
    )
    keep = np.ones((coarse.shape[0] - 1, coarse.shape[1] - 1), dtype=bool)
    keep[top:bottom, left:right] = False
    nc = coarse.shape[0] * coarse.shape[1]
    vertices = np.concatenate((coarse.reshape(-1, 7), fine.reshape(-1, 7)))
    triangles = np.concatenate(
        (triangulate(coarse)[keep].ravel(), triangulate(fine, nc).ravel())
    )
    return vertices, triangles


def mesh_vertices(east, north, elevation, dx, dy, shadow):
    mesh_x, mesh_y = np.meshgrid(east, north)
    return np.stack(
        (mesh_x, mesh_y, elevation, -dx, -dy, np.ones_like(dx), shadow),
        axis=-1,
    ).astype("f4")


def triangulate(vertices, offset=0):
    ny, nx, _ = vertices.shape
    grid = np.arange(offset, offset + nx * ny, dtype="u4").reshape(ny, nx)
    nw, ne, sw, se = grid[:-1, :-1], grid[:-1, 1:], grid[1:, :-1], grid[1:, 1:]
    return np.stack((nw, sw, ne, ne, sw, se), axis=-1)


def api(library, name, returns, *args):
    func = getattr(library, name)
    func.restype = returns
    func.argtypes = args
    return func


def start_gl(width, height):
    egl = C.CDLL("libEGL.so.1")
    ptr, integer, uint = C.c_void_p, C.c_int, C.c_uint
    display = api(egl, "eglGetPlatformDisplay", ptr, uint, ptr, ptr)(0x31DD, None, None)
    if not display or not api(egl, "eglInitialize", uint, ptr, ptr, ptr)(
        display, None, None
    ):
        raise RuntimeError("Could not start surfaceless Mesa EGL")
    api(egl, "eglBindAPI", uint, uint)(0x30A2)  # EGL_OPENGL_API
    config_spec = (integer * 15)(
        0x3033, 1, 0x3040, 8, 0x3024, 8, 0x3023, 8, 0x3022, 8, 0x3025, 24, 0x3038, 0, 0
    )
    config, count = ptr(), integer()
    choose = api(egl, "eglChooseConfig", uint, ptr, ptr, ptr, integer, ptr)
    if (
        not choose(display, config_spec, C.byref(config), 1, C.byref(count))
        or not count.value
    ):
        raise RuntimeError("Could not choose an EGL pbuffer configuration")
    surface_spec = (integer * 5)(0x3057, width, 0x3056, height, 0x3038)
    surface = api(egl, "eglCreatePbufferSurface", ptr, ptr, ptr, ptr)(
        display,
        config,
        surface_spec,
    )
    context_spec = (integer * 7)(0x3098, 3, 0x30FB, 3, 0x30FD, 1, 0x3038)
    context = api(egl, "eglCreateContext", ptr, ptr, ptr, ptr, ptr)(
        display,
        config,
        None,
        context_spec,
    )
    current = api(egl, "eglMakeCurrent", uint, ptr, ptr, ptr, ptr)
    if not surface or not context or not current(display, surface, surface, context):
        raise RuntimeError("Could not create an OpenGL 3.3 core context")
    return C.CDLL("libGL.so.1")


class Renderer:
    def __init__(self, width, height):
        library = start_gl(width, height)
        self.width, self.height = width, height
        self.pixels = np.empty((height, width, 3), dtype="u1")
        i, u, p, f, b = C.c_int, C.c_uint, C.c_void_p, C.c_float, C.c_ubyte
        signatures = {
            "Viewport": (None, i, i, i, i),
            "PixelStorei": (None, u, i),
            "CreateShader": (u, u),
            "ShaderSource": (None, u, i, p, p),
            "CompileShader": (None, u),
            "GetShaderiv": (None, u, u, p),
            "GetShaderInfoLog": (None, u, i, p, p),
            "CreateProgram": (u,),
            "AttachShader": (None, u, u),
            "LinkProgram": (None, u),
            "GetProgramiv": (None, u, u, p),
            "GetProgramInfoLog": (None, u, i, p, p),
            "UseProgram": (None, u),
            "GenVertexArrays": (None, i, p),
            "BindVertexArray": (None, u),
            "GenBuffers": (None, i, p),
            "BindBuffer": (None, u, u),
            "BufferData": (None, u, C.c_ssize_t, p, u),
            "VertexAttribPointer": (None, u, i, u, b, i, p),
            "EnableVertexAttribArray": (None, u),
            "GetUniformLocation": (i, u, C.c_char_p),
            "Uniform3f": (None, i, f, f, f),
            "Uniform2f": (None, i, f, f),
            "UniformMatrix4fv": (None, i, i, b, p),
            "Enable": (None, u),
            "Disable": (None, u),
            "Clear": (None, u),
            "DrawArrays": (None, u, i, i),
            "DrawElements": (None, u, i, u, p),
            "ReadPixels": (None, i, i, i, i, u, u, p),
        }
        self.gl = {
            name: api(library, "gl" + name, *signature)
            for name, signature in signatures.items()
        }
        gl = self.gl
        self.land = self.program(VERTEX, TERRAIN)
        self.sky = self.program(SCREEN, SKY)
        gl["Viewport"](0, 0, width, height)
        gl["PixelStorei"](0x0D05, 1)  # GL_PACK_ALIGNMENT
        self.vao = u()
        gl["GenVertexArrays"](1, C.byref(self.vao))
        gl["BindVertexArray"](self.vao)
        vertices, triangles = terrain()
        self.count = triangles.size
        self.buffers = (u * 2)()
        gl["GenBuffers"](2, self.buffers)
        for target, buffer, data in zip(
            (0x8892, 0x8893), self.buffers, (vertices, triangles)
        ):
            gl["BindBuffer"](target, buffer)
            gl["BufferData"](target, data.nbytes, data.ctypes.data, 0x88E4)
        for location, size, offset in ((0, 3, 0), (1, 3, 12), (2, 1, 24)):
            gl["VertexAttribPointer"](location, size, 0x1406, False, 28, offset)
            gl["EnableVertexAttribArray"](location)

    def verify_shader(self, item, status, get_status, get_log):
        result = C.c_int()
        get_status(item, status, C.byref(result))
        if not result.value:
            log = C.create_string_buffer(8192)
            get_log(item, len(log), None, log)
            raise RuntimeError(log.value.decode())

    def program(self, vertex, fragment):
        gl = self.gl
        program = gl["CreateProgram"]()
        for kind, source in ((0x8B31, vertex), (0x8B30, fragment)):
            shader = gl["CreateShader"](kind)
            code = C.c_char_p(source.lstrip().encode())
            gl["ShaderSource"](shader, 1, C.byref(code), None)
            gl["CompileShader"](shader)
            self.verify_shader(
                shader, 0x8B81, gl["GetShaderiv"], gl["GetShaderInfoLog"]
            )
            gl["AttachShader"](program, shader)
        gl["LinkProgram"](program)
        self.verify_shader(program, 0x8B82, gl["GetProgramiv"], gl["GetProgramInfoLog"])
        return program

    def frame(self, t):
        gl = self.gl
        eye, target, roll = camera(t)
        forward = target - eye
        forward /= np.linalg.norm(forward)
        right = np.cross(forward, (0, 0, 1))
        right /= np.linalg.norm(right)
        up = np.cross(right, forward)
        right = right * math.cos(roll) + up * math.sin(roll)
        up = np.cross(right, forward)
        lens_y = math.tan(math.radians(38) / 2)
        lens_x = lens_y * self.width / self.height
        view = np.eye(4)
        view[:3, :3] = np.stack((right, up, -forward))
        view[:3, 3] = -view[:3, :3] @ eye
        near, far = 0.08, 230
        projection = np.array(
            [
                [1 / lens_x, 0, 0, 0],
                [0, 1 / lens_y, 0, 0],
                [0, 0, -(far + near) / (far - near), -2 * far * near / (far - near)],
                [0, 0, -1, 0],
            ]
        )
        matrix = (projection @ view).astype("f4")
        gl["Disable"](0x0B71)  # GL_DEPTH_TEST
        gl["UseProgram"](self.sky)
        for name, vector in (
            (b"sun", SUN),
            (b"forward", forward),
            (b"right", right),
            (b"up", up),
        ):
            gl["Uniform3f"](gl["GetUniformLocation"](self.sky, name), *vector)
        gl["Uniform2f"](gl["GetUniformLocation"](self.sky, b"lens"), lens_x, lens_y)
        gl["DrawArrays"](4, 0, 3)
        gl["Clear"](0x00000100)  # GL_DEPTH_BUFFER_BIT
        gl["Enable"](0x0B71)
        gl["UseProgram"](self.land)
        gl["Uniform3f"](gl["GetUniformLocation"](self.land, b"sun"), *SUN)
        gl["Uniform3f"](gl["GetUniformLocation"](self.land, b"eye"), *eye)
        gl["UniformMatrix4fv"](
            gl["GetUniformLocation"](self.land, b"viewProjection"),
            1,
            True,
            matrix.ctypes.data,
        )
        gl["DrawElements"](4, self.count, 0x1405, None)
        gl["ReadPixels"](
            0, 0, self.width, self.height, 0x1907, 0x1401, self.pixels.ctypes.data
        )
        return self.pixels[::-1]


def camera(t):
    # A descending arc northeast from the Lesser Caucasus foothills to Vani.
    eased = t * t * (3 - 2 * t)
    travel = 0.52 * t + 0.48 * eased
    eye = np.array(
        (
            -18 + 15.0 * travel,
            -24 + 19.2 * travel,
            3.9 - 2.25 * travel + 0.24 * math.sin(math.pi * travel),
        )
    )
    target = np.array((-2.5 + 2.5 * eased, 3.8 - 3.8 * eased, 0.152))
    roll = math.radians(-1.6 * math.sin(math.pi * t) - 0.6 * (1 - eased))
    return eye, target, roll


def encode(renderer, directory):
    video = directory / "flight.mp4"
    poster = directory / "flight.webp"
    command = [
        "ffmpeg",
        "-hide_banner",
        "-loglevel",
        "error",
        "-f",
        "rawvideo",
        "-pixel_format",
        "rgb24",
        "-video_size",
        f"{WIDTH}x{HEIGHT}",
        "-framerate",
        str(FPS),
        "-i",
        "pipe:0",
        "-an",
        "-c:v",
        "libx264",
        "-threads",
        "3",
        "-preset",
        "fast",
        "-crf",
        "19",
        "-maxrate",
        "2900k",
        "-bufsize",
        "1400k",
        "-vf",
        "scale=out_color_matrix=bt709,format=yuv420p",
        "-color_primaries",
        "bt709",
        "-color_trc",
        "bt709",
        "-colorspace",
        "bt709",
        "-movflags",
        "+faststart",
        str(video),
    ]
    with subprocess.Popen(command, stdin=subprocess.PIPE) as encoder:
        if encoder.stdin is None:
            raise RuntimeError("Could not open the FFmpeg frame stream")
        for frame in range(FPS * DURATION):
            rgb = renderer.frame(frame / (FPS * DURATION - 1))
            if frame == FPS * 5:
                Image.fromarray(rgb).save(poster, quality=91, method=6)
            encoder.stdin.write(rgb.tobytes())
            if frame % (FPS * 2) == 0:
                print(f"Rendered {frame}/{FPS * DURATION} frames", flush=True)
        encoder.stdin.close()
        if encoder.wait() != 0:
            raise RuntimeError("FFmpeg could not encode the flight")
    if video.stat().st_size >= 5_000_000:
        raise RuntimeError("Encoded flight exceeds the 5 MB limit")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "--proof", type=Path, help="Write a three-frame contact sheet instead"
    )
    args = parser.parse_args()
    if args.proof:
        renderer = Renderer(640, 360)
        sheet = Image.new("RGB", (640, 360 * 3))
        for index, t in enumerate((0.0, 0.45, 1.0)):
            sheet.paste(Image.fromarray(renderer.frame(t)), (0, index * 360))
        sheet.save(args.proof)
        return
    renderer = Renderer(WIDTH, HEIGHT)
    output = ROOT / "public" / "cinema"
    with TemporaryDirectory(prefix="vani-flight-") as work:
        directory = Path(work)
        encode(renderer, directory)
        output.mkdir(exist_ok=True)
        for name in ("flight.webp", "flight.mp4"):
            copyfile(directory / name, output / name)


if __name__ == "__main__":
    main()
