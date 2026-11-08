// All actions that can be performed on a video element should be defined here. This is to ensure that all actions are centralized and can be easily maintained.
// This file should not contain any logic that is specific to a particular video element. Instead, it should contain generic actions that can be performed on any video element.

export function playVideo(video: HTMLVideoElement): void {
  video.play();
}

export function pauseVideo(video: HTMLVideoElement): void {
  video.pause();
}

export function seekVideo(video: HTMLVideoElement, time: number): void {
  video.currentTime = time;
}

export function jumpToTime(video: HTMLVideoElement, time: number): void {
  video.currentTime = time;
}