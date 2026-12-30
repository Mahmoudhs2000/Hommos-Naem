let cachedResult: boolean | null = null;

/**
 * Detects software WebGL rasterizers (SwiftShader, llvmpipe, WARP) using the GPU
 * renderer string so pixel ratio and shadows stay responsive without changing scene content.
 */
export function detectSoftwareGl(): boolean {
  if (cachedResult !== null) {
    return cachedResult;
  }
  if (typeof document === 'undefined') {
    return false;
  }
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) {
      cachedResult = true;
      return true;
    }
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const rendererString = String(gl.getParameter(param) ?? '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    cachedResult = /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(rendererString);
    return cachedResult;
  } catch {
    cachedResult = false;
    return false;
  }
}
