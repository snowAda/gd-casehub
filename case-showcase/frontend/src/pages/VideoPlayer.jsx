import React, { useState, useEffect, useRef } from 'react';

const VideoPlayer = ({ videoUrl, poster, onPlay, onPause }) => {
  const videoRef = useRef(null);
  const playerRef = useRef(null);
  const onPlayRef = useRef(onPlay);
  const onPauseRef = useRef(onPause);

  // 用 ref 持有最新回调，避免因回调引用变化导致播放器重建
  useEffect(() => {
    onPlayRef.current = onPlay;
    onPauseRef.current = onPause;
  }, [onPlay, onPause]);

  useEffect(() => {
    let disposed = false;

    const initPlayer = async () => {
      try {
        const { default: videojsLib } = await import('video.js');
        if (disposed || !videoRef.current || playerRef.current) return;

        const player = videojsLib(videoRef.current, {
          controls: true,
          autoplay: false,
          preload: 'metadata',
          poster: poster,
          responsive: true,
          fluid: true,
          controlBar: {
            volumePanel: {
              inline: false
            }
          }
        });

        player.src({ src: videoUrl, type: 'video/mp4' });
        player.on('play', () => onPlayRef.current && onPlayRef.current());
        player.on('pause', () => onPauseRef.current && onPauseRef.current());
        playerRef.current = player;
      } catch (error) {
        console.error('Failed to initialize video player:', error);
      }
    };

    initPlayer();

    return () => {
      disposed = true;
      if (playerRef.current) {
        playerRef.current.dispose();
        playerRef.current = null;
      }
    };
  }, [videoUrl, poster]);

  return (
    <div data-vjs-player>
      <video
        ref={videoRef}
        className="video-js vjs-default-skin vjs-big-play-centered vjs-16-9"
        controls
        preload="auto"
      >
        您的浏览器不支持视频播放
      </video>
    </div>
  );
};

export default VideoPlayer;
