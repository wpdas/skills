// The mascot, in a fragment shader (GLSL ES 3): a shape described by its distance to each point. This one is only an
// example, a pebble with an antenna. Replace the parts marked DRAW with the mascot of the pictures and keep the rest.
// The body is about 1 to each side of the middle; the canvas shows 1.42, which leaves room for a glow, ears and a jump.
export const shader = `#version 300 es
precision highp float;
uniform vec2 uRes;    // the canvas, in pixels
uniform float uTime;  // seconds
uniform float uYaw, uPitch, uRoll;  // where the head is turned to
uniform float uSquash;              // height of the body, 1 at rest
uniform vec2 uLook;                 // the eyes, -1 to 1, right and up
uniform float uOpen, uArc;          // eyes: open, and when closed how curved (1 happy, below 0 asleep)
uniform float uSmile, uMouthWidth;  // mouth
uniform float uGlow;                // 1 at rest, less asleep, more when happy
out vec4 color;

mat3 turn;

// ---- shapes ----
float ellipse(vec2 p, vec2 r) { return (length(p / r) - 1.) * min(r.x, r.y); }
float roundBox(vec2 p, vec2 half_, float r) { vec2 q = abs(p) - half_ + r; return length(max(q, 0.)) + min(max(q.x, q.y), 0.) - r; }
float capsule(vec3 p, vec3 a, vec3 b, float r) { vec3 d = b - a; return length(p - a - d * clamp(dot(p - a, d) / dot(d, d), 0., 1.)) - r; }
float blend(float a, float b, float k) { float h = max(k - abs(a - b), 0.) / k; return min(a, b) - h * h * k * .25; }
// An arc of a true circle, w to each side and k high, with round ends: eyes that smile, mouths. Its lowest point is at 0
// and it opens upwards; k below 0 turns it over. A parabola here leaves streaks of light at its ends.
float arc(vec2 p, float w, float k, float thickness) {
  float h = abs(k);
  if (h < .004) return length(vec2(max(abs(p.x) - w, 0.), p.y)) - thickness;
  float y = p.y * sign(k) + h * .5, r = (w * w + h * h) / (2. * h);
  vec2 q = vec2(abs(p.x), y - r);
  float end = atan(w, r - h);
  return (atan(q.x, -q.y) < end ? abs(length(q) - r) : length(q - vec2(sin(end), -cos(end)) * r)) - thickness;
}

// ---- DRAW: the body ----
// The distance to it, and which part is the nearest: 0 the body, 1 the ball of the antenna.
vec2 body(vec3 p) {
  float pebble = (pow(dot(pow(abs(p) / vec3(1., .86, .9), vec3(2.3)), vec3(1.)), 1. / 2.3) - 1.) * .8;
  float stem = capsule(p, vec3(0., .8, 0.), vec3(.05, 1.04, 0.), .035);
  float ball = length(p - vec3(.06, 1.1, 0.)) - .1;
  float all_ = blend(pebble, stem, .08);
  return ball < all_ ? vec2(ball, 1.) : vec2(all_, 0.);
}

vec3 toBody(vec3 p) { p.y /= uSquash; return turn * p; }
vec2 map(vec3 p) { return body(toBody(p)); }
vec3 normalAt(vec3 p) {
  vec2 e = vec2(.0015, -.0015);
  return normalize(e.xyy * map(p + e.xyy).x + e.yyx * map(p + e.yyx).x + e.yxy * map(p + e.yxy).x + e.xxx * map(p + e.xxx).x);
}

// ---- DRAW: what it is made of and the light ----
const vec3 BODY = vec3(.98, .47, .35);
const vec3 ACCENT = vec3(1., .82, .35);
const vec3 GLOW = vec3(1., .62, .42);
const vec3 INK = vec3(.20, .07, .10);
vec3 material(vec3 n, vec3 view, float part) {
  vec3 base = part > .5 ? ACCENT * (.75 + .35 * uGlow) : BODY;
  vec3 light = normalize(vec3(-.5, .8, .6));
  float wrap = dot(n, light) * .5 + .5;
  vec3 c = base * mix(vec3(.50, .36, .46), vec3(1.08, 1.05, 1.02), wrap);
  c += vec3(1.) * .32 * smoothstep(.86, .99, dot(reflect(-view, n), light));       // a soft highlight, not a white hole
  c += GLOW * .30 * pow(1. - max(dot(n, view), 0.), 3.) * (.5 + .5 * uGlow);        // light around the edge
  return c;
}

// ---- DRAW: the face, over the front of the body, in its own coordinates ----
vec3 face(vec3 c, vec2 p, float soft) {
  vec2 f = p - uLook * vec2(.12, .10);  // the face slides over the body: more than this and an eye falls off the edge
  vec2 eye = vec2(abs(f.x) - .30, f.y - .04);
  float open = ellipse(eye, vec2(.095, .15 * max(uOpen, .12)));
  float shut = arc(eye, .10, -uArc * .13, .03);
  float d = mix(shut, open, smoothstep(.12, .38, uOpen));
  c = mix(c, INK, smoothstep(soft, -soft, d));
  float shine = ellipse(vec2(f.x - sign(f.x) * .30, f.y - .04) - vec2(.03, .065), vec2(.028, .036));
  c = mix(c, vec3(1.), smoothstep(soft, -soft, shine) * smoothstep(.6, .9, uOpen));
  c = mix(c, INK, smoothstep(soft, -soft, arc(f - vec2(0., -.24), uMouthWidth, uSmile * .08, .024)));
  float cheek = ellipse(vec2(abs(f.x) - .50, f.y + .16), vec2(.11, .07));
  return mix(c, vec3(1., .36, .36), .35 * smoothstep(.06, -.06, cheek));
}

// ---- keep: the camera, the edge and the glow ----
void main() {
  vec2 uv = (gl_FragCoord.xy * 2. - uRes) / min(uRes.x, uRes.y) * 1.42;
  float cy = cos(uYaw), sy = sin(uYaw), cp = cos(uPitch), sp = sin(uPitch), cr = cos(uRoll), sr = sin(uRoll);
  turn = mat3(cy, 0., sy, 0., 1., 0., -sy, 0., cy) * mat3(1., 0., 0., 0., cp, -sp, 0., sp, cp) * mat3(cr, -sr, 0., sr, cr, 0., 0., 0., 1.);
  vec3 eye = vec3(0., 0., 6.), ray = normalize(vec3(uv, -6.));
  float t = 4.6, nearest = 9., at = t;
  for (int i = 0; i < 72; i++) {
    float d = map(eye + ray * t).x;
    if (d < nearest) { nearest = d; at = t; }
    if (d < .0008 || t > 7.6) break;
    t += d * .85;
  }
  float pixel = 1.42 * 2. / min(uRes.x, uRes.y);
  float cover = 1. - smoothstep(0., pixel * 1.3, nearest);
  float halo = exp(-max(nearest, 0.) * 6.) * .38 * uGlow * smoothstep(1.42, 1.08, length(uv));
  vec3 c = vec3(0.);
  if (cover > 0.) {
    vec3 p = eye + ray * at, n = normalAt(p), q = toBody(p);
    float part = body(q).y;
    c = material(n, -ray, part);
    if (q.z > 0. && part < .5) c = face(c, q.xy, pixel * 1.2);
    c = clamp(c, 0., 1.);
  }
  color = vec4(c * cover + GLOW * halo * (1. - cover), cover + (1. - cover) * halo);
}`;
