/* What the backgrounds that the graphics card draws have in common. */

export type GL = WebGL2RenderingContext;

/** ms the page takes to change theme, and to fade from one background to the next */
export const THEME_MS = 700;
export const FADE_MS = 600;

/** CSS `ease`, so that the drawings keep in step with the page's own colours */
export const ease = (x: number) => {
  if (x <= 0) return 0;
  if (x >= 1) return 1;
  const bezier = (a: number, b: number, u: number) => 3 * (1 - u) * (1 - u) * u * a + 3 * (1 - u) * u * u * b + u * u * u;
  let low = 0;
  let high = 1;
  for (let i = 0; i < 16; i++) {
    const middle = (low + high) / 2;
    if (bezier(0.25, 0.25, middle) < x) low = middle;
    else high = middle;
  }
  return bezier(0.1, 1, low);
};

export type Program = ReturnType<typeof build>;

/**
 * Makes a program for the graphics card. Throws if it can't.
 * @param common goes before both shaders
 * @param writes what the vertex shader writes to a buffer, if it works things out instead of drawing
 */
export const build = (gl: GL, common: string, vertex: string, fragment: string, writes: string[] = []) => {
  const program = gl.createProgram()!;
  const shaders = [
    [gl.VERTEX_SHADER, vertex],
    [gl.FRAGMENT_SHADER, fragment],
  ].map(([type, source]) => {
    const shader = gl.createShader(type as number)!;
    gl.shaderSource(shader, common + source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
    return shader;
  });
  if (writes.length > 0) gl.transformFeedbackVaryings(program, writes, gl.INTERLEAVED_ATTRIBS);
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS) && !gl.isContextLost()) {
    throw new Error([gl.getProgramInfoLog(program), ...shaders.map((it) => gl.getShaderInfoLog(it))].filter(Boolean).join("\n"));
  }
  const places = new Map<string, WebGLUniformLocation | null>();
  const placeOf = (name: string) => {
    if (!places.has(name)) places.set(name, gl.getUniformLocation(program, name));
    return places.get(name) ?? null;
  };
  return {
    /**
     * Lets one of its attributes read from the buffer that is bound.
     * @param each 1 if it goes on with every copy that is drawn instead of every corner
     */
    read: (name: string, size: number, stride: number, offset: number, each = 0) => {
      const at = gl.getAttribLocation(program, name);
      if (at < 0) return;
      gl.enableVertexAttribArray(at);
      gl.vertexAttribPointer(at, size, gl.FLOAT, false, stride * 4, offset * 4);
      gl.vertexAttribDivisor(at, each);
    },
    use: (values: Record<string, readonly number[]>) => {
      gl.useProgram(program);
      for (const name in values) {
        const value = values[name];
        const at = placeOf(name);
        if (value.length === 1) gl.uniform1fv(at, value);
        else if (value.length === 2) gl.uniform2fv(at, value);
        else if (value.length === 3) gl.uniform3fv(at, value);
        else gl.uniform4fv(at, value);
      }
    },
  };
};
