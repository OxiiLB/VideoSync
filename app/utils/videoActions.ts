// All actions that can be performed on a video element should be defined here. This is to ensure that all actions are centralized and can be easily maintained.
// This file should not contain any logic that is specific to a particular video element. Instead, it should contain generic actions that can be performed on any video element.

/**
 * Starts playback. Returns the browser's `play()` promise, which rejects
 * when autoplay rules block playback, so callers can ask the user to click.
 */
export function playVideo(video: HTMLVideoElement): Promise<void> {
  return video.play();
}

export function pauseVideo(video: HTMLVideoElement): void {
  video.pause();
}

/** Moves playback to `time`, in seconds. */
export function seekVideo(video: HTMLVideoElement, time: number): void {
  video.currentTime = time;
}
