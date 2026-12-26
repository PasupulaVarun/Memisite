// Using a GPU delegate over a software WebGL renderer can block the UI for
// seconds per frame. Keep this capability check local and discard its context.
let softwareRenderer: boolean | undefined;
export function preferCpu(): boolean {
  if (softwareRenderer !== undefined) return softwareRenderer;
  let gl: WebGL2RenderingContext | null = null;
  try {
    gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return (softwareRenderer = true);
    const info = gl.getExtension('WEBGL_debug_renderer_info');
    const renderer = info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : '';
    softwareRenderer = /swiftshader|llvmpipe|software rasterizer|software adapter/i.test(renderer);
  } catch {
    softwareRenderer = true;
  } finally {
    gl?.getExtension('WEBGL_lose_context')?.loseContext();
  }
  return softwareRenderer;
}
