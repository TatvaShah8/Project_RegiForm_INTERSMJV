// Keep the camera preview smooth while decoding at most ten frames per second.
export function createFrameSampler() {
  let last = -Infinity;
  return (video: HTMLVideoElement, canvas: HTMLCanvasElement) => {
    const now = performance.now();
    if (now - last < 100 || video.readyState < 2 || !video.videoWidth || !video.videoHeight) return false;
    last = now;
    const scale = Math.min(1, 960 / Math.max(video.videoWidth, video.videoHeight));
    const width = Math.round(video.videoWidth * scale);
    const height = Math.round(video.videoHeight * scale);
    if (canvas.width !== width) canvas.width = width;
    if (canvas.height !== height) canvas.height = height;
    return true;
  };
}
