import React, { useEffect, useRef, useState } from 'react';
import { Camera, CameraOff, FlipHorizontal, Square } from 'lucide-react';
import { Button } from '@/components/ui/button';

const recordingTypes = [
  'video/mp4;codecs=h264,aac',
  'video/mp4',
  'video/webm;codecs=vp9,opus',
  'video/webm;codecs=vp8,opus',
  'video/webm',
];

function getRecordingType() {
  const recorder = window.MediaRecorder;
  if (typeof recorder.isTypeSupported !== 'function') return '';
  return recordingTypes.find((type) => recorder.isTypeSupported(type)) || '';
}

function getFileExtension(type) {
  return type.includes('mp4') ? 'mp4' : 'webm';
}

export default function VideoRecorder({ onRecording, disabled = false }) {
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const recorderRef = useRef(null);
  const chunksRef = useRef([]);
  const shouldUploadRef = useRef(false);
  const [stream, setStream] = useState(null);
  const [cameraFacing, setCameraFacing] = useState('environment');
  const [isStarting, setIsStarting] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [error, setError] = useState('');

  useEffect(() => {
    if (videoRef.current) videoRef.current.srcObject = stream;
  }, [stream]);

  useEffect(() => {
    if (!isRecording) return undefined;
    const timer = window.setInterval(() => setElapsedSeconds((seconds) => seconds + 1), 1000);
    return () => window.clearInterval(timer);
  }, [isRecording]);

  useEffect(() => () => {
    shouldUploadRef.current = false;
    if (recorderRef.current?.state === 'recording') recorderRef.current.stop();
    streamRef.current?.getTracks().forEach((track) => track.stop());
  }, []);

  const openCamera = async (facingMode) => {
    if (!window.isSecureContext) {
      setError('Camera recording needs a secure connection (HTTPS). You can still choose a video file below.');
      return;
    }
    if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) {
      setError('Camera recording is not supported in this browser. You can still choose a video file below.');
      return;
    }

    setIsStarting(true);
    setError('');
    try {
      const nextStream = await navigator.mediaDevices.getUserMedia({
        audio: true,
        video: { facingMode: { ideal: facingMode } },
      });
      streamRef.current?.getTracks().forEach((track) => track.stop());
      streamRef.current = nextStream;
      setCameraFacing(facingMode);
      setStream(nextStream);
    } catch (cameraError) {
      setError(cameraError.name === 'NotAllowedError'
        ? 'Camera or microphone permission was denied. Allow access in your browser settings and try again. Your browser will not show another prompt if access was already granted.'
        : 'Could not open the camera and microphone. Check that they are available and try again.');
    } finally {
      setIsStarting(false);
    }
  };

  const startRecording = () => {
    if (!streamRef.current || disabled) return;
    try {
      const mimeType = getRecordingType();
      const recorder = new window.MediaRecorder(streamRef.current, mimeType ? { mimeType } : undefined);
      chunksRef.current = [];
      shouldUploadRef.current = false;
      recorderRef.current = recorder;
      recorder.ondataavailable = (event) => {
        if (event.data.size) chunksRef.current.push(event.data);
      };
      recorder.onerror = () => {
        setError('Recording stopped because the browser encountered an error.');
        setIsRecording(false);
      };
      recorder.onstop = () => {
        const type = recorder.mimeType || mimeType || 'video/webm';
        const file = new File(chunksRef.current, `live-lesson-${Date.now()}.${getFileExtension(type)}`, { type });
        chunksRef.current = [];
        streamRef.current?.getTracks().forEach((track) => track.stop());
        streamRef.current = null;
        setStream(null);
        if (shouldUploadRef.current && file.size) onRecording(file);
        else if (shouldUploadRef.current) setError('The recording was empty. Please try recording again.');
        shouldUploadRef.current = false;
      };
      recorder.start();
      setElapsedSeconds(0);
      setError('');
      setIsRecording(true);
    } catch {
      setError('Could not start recording. Try a different browser or upload a video file instead.');
    }
  };

  const stopRecording = () => {
    if (recorderRef.current?.state === 'recording') {
      shouldUploadRef.current = true;
      recorderRef.current.stop();
    }
    setIsRecording(false);
  };

  const closeCamera = () => {
    if (isRecording) stopRecording();
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    setStream(null);
  };

  const toggleCamera = () => {
    if (!isRecording && !isStarting) {
      const nextFacing = cameraFacing === 'environment' ? 'user' : 'environment';
      streamRef.current?.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
      setStream(null);
      openCamera(nextFacing);
    }
  };

  const formattedDuration = `${Math.floor(elapsedSeconds / 60)}:${String(elapsedSeconds % 60).padStart(2, '0')}`;

  return (
    <div className="rounded-xl border border-slate-200 p-4 text-left">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="font-medium text-slate-800">Record a lesson with this device</p>
          <p className="text-xs text-slate-500">Tap "Enable camera and microphone" to request access. If you already allowed access, the camera opens without another prompt.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {!stream ? (
            <Button type="button" variant="outline" onClick={() => openCamera(cameraFacing)} disabled={disabled || isStarting}>
              <Camera className="mr-2 h-4 w-4" />
              {isStarting ? 'Waiting for permission...' : 'Enable camera and microphone'}
            </Button>
          ) : (
            <>
              {isRecording ? (
                <Button type="button" variant="destructive" onClick={stopRecording} disabled={disabled}>
                  <Square className="mr-2 h-4 w-4" /> Stop & upload ({formattedDuration})
                </Button>
              ) : (
                <Button type="button" onClick={startRecording} disabled={disabled}>
                  <Camera className="mr-2 h-4 w-4" /> Start recording
                </Button>
              )}
              <Button
                type="button"
                variant="outline"
                size="icon"
                aria-label={cameraFacing === 'environment' ? 'Switch to front camera' : 'Switch to rear camera'}
                onClick={toggleCamera}
                disabled={disabled || isRecording || isStarting}
              >
                <FlipHorizontal className="h-4 w-4" />
              </Button>
              {!isRecording && (
                <Button type="button" variant="outline" size="icon" aria-label="Close camera" onClick={closeCamera}>
                  <CameraOff className="h-4 w-4" />
                </Button>
              )}
            </>
          )}
        </div>
      </div>
      {stream && (
        <video
          ref={videoRef}
          autoPlay
          muted
          playsInline
          className="mt-4 max-h-80 w-full rounded-lg bg-black object-contain"
          aria-label="Camera preview"
        />
      )}
      {error && <p role="alert" className="mt-3 text-sm text-red-600">{error}</p>}
      {isRecording && <p aria-live="polite" className="mt-2 text-sm font-medium text-red-600">Recording with audio · {formattedDuration}</p>}
    </div>
  );
}
