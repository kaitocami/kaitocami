(() => {
  const image = document.querySelector('.brand-mark');
  const link = image.parentElement;
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

  function compileShader(gl, type, source) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    return gl.getShaderParameter(shader, gl.COMPILE_STATUS) ? shader : null;
  }

  function setup() {
    const canvas = document.createElement('canvas');
    canvas.className = 'brand-motion';
    canvas.setAttribute('aria-hidden', 'true');
    canvas.width = image.naturalWidth;
    canvas.height = image.naturalHeight;

    const gl = canvas.getContext('webgl', { antialias: false, powerPreference: 'low-power' });
    if (!gl) return;

    const vertex = compileShader(gl, gl.VERTEX_SHADER, `
      attribute vec2 position;
      varying vec2 uv;
      void main() {
        uv = position * vec2(.5, -.5) + .5;
        gl_Position = vec4(position, 0., 1.);
      }
    `);
    const fragment = compileShader(gl, gl.FRAGMENT_SHADER, `
      precision mediump float;
      uniform sampler2D logo;
      uniform float phase;
      varying vec2 uv;
      void main() {
        float x = sin(uv.y * 11. + phase * 2. + sin(uv.x * 5. + phase));
        float y = sin(uv.x * 9. - phase * 2. + sin(uv.y * 7. - phase));
        vec2 drift = vec2(x * .027, y * .025);
        gl_FragColor = texture2D(logo, uv + drift);
      }
    `);
    if (!vertex || !fragment) return;

    const program = gl.createProgram();
    gl.attachShader(program, vertex);
    gl.attachShader(program, fragment);
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return;
    gl.useProgram(program);
    gl.deleteShader(vertex);
    gl.deleteShader(fragment);

    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const position = gl.getAttribLocation(program, 'position');
    gl.enableVertexAttribArray(position);
    gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0);

    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
    if (gl.getError() !== gl.NO_ERROR) return;
    gl.viewport(0, 0, canvas.width, canvas.height);
    const phase = gl.getUniformLocation(program, 'phase');
    const events = new AbortController();
    let visible = false;
    let frame;

    function render() {
      // Use a shared clock so the wave continues in phase between sections.
      gl.uniform1f(phase, 2 * Math.PI * ((Date.now() % 16000) / 16000));
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      frame = requestAnimationFrame(render);
    }

    function syncPlayback() {
      cancelAnimationFrame(frame);
      const active = visible && !document.hidden && !reducedMotion.matches;
      link.classList.toggle('is-animated', active);
      if (active) render();
    }

    const visibility = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      syncPlayback();
    });
    canvas.addEventListener('webglcontextlost', () => {
      cancelAnimationFrame(frame);
      visibility.disconnect();
      events.abort();
      link.classList.remove('is-animated');
      canvas.remove();
    }, { once: true });
    link.append(canvas);
    visibility.observe(link);
    document.addEventListener('visibilitychange', syncPlayback, { signal: events.signal });
    reducedMotion.addEventListener('change', syncPlayback, { signal: events.signal });
  }

  image.decode().then(setup).catch(() => {
    // Keep the original image visible when graphics initialization fails.
  });
})();
