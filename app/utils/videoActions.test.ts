import { describe, expect, it, vi } from 'vitest';
import { pauseVideo, playVideo, seekVideo } from './videoActions';

function fakeVideo(playResult: Promise<void> = Promise.resolve()) {
  return {
    currentTime: 0,
    play: vi.fn(() => playResult),
    pause: vi.fn(),
  } as unknown as HTMLVideoElement & { play: ReturnType<typeof vi.fn>; pause: ReturnType<typeof vi.fn> };
}

describe('videoActions', () => {
  it('playVideo starts playback and resolves when it succeeds', async () => {
    const video = fakeVideo();
    await expect(playVideo(video)).resolves.toBeUndefined();
    expect(video.play).toHaveBeenCalledOnce();
  });

  it('playVideo rejects when the browser blocks autoplay', async () => {
    const blocked = new DOMException('play() failed', 'NotAllowedError');
    const video = fakeVideo(Promise.reject(blocked));
    await expect(playVideo(video)).rejects.toBe(blocked);
  });

  it('pauseVideo pauses the video', () => {
    const video = fakeVideo();
    pauseVideo(video);
    expect(video.pause).toHaveBeenCalledOnce();
  });

  it('seekVideo moves playback to the given time', () => {
    const video = fakeVideo();
    seekVideo(video, 42.5);
    expect(video.currentTime).toBe(42.5);
  });
});
