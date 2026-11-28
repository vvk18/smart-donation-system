"use client";

import { useRef, useState, useEffect, useCallback } from "react";

export default function CameraCapture({
  onCaptureAction,
}: {
  onCaptureAction: (file: File) => void;
}) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [isStreaming, setIsStreaming] = useState(false);
  const [stream, setStream] = useState<MediaStream | null>(null);

  const startCamera = async () => {
    try {
      const mediaStream = await navigator.mediaDevices.getUserMedia({ video: true });
      setStream(mediaStream);
      setIsStreaming(true);
    } catch {
      alert("Camera access denied or not available!");
    }
  };

  useEffect(() => {
    if (isStreaming && videoRef.current && stream) {
      videoRef.current.srcObject = stream;
    }
  }, [isStreaming, stream]);

  const stopCamera = useCallback(() => {
    if (stream) {
      stream.getTracks().forEach((track) => track.stop());
    }
    setStream(null);
    setIsStreaming(false);
  }, [stream]);

  // Cleanup camera on unmount
  useEffect(() => {
    return () => {
      if (stream) {
        stream.getTracks().forEach((track) => track.stop());
      }
    };
  }, [stream]);

  const captureImage = () => {
    if (videoRef.current && canvasRef.current) {
      const context = canvasRef.current.getContext("2d");
      canvasRef.current.width = videoRef.current.videoWidth;
      canvasRef.current.height = videoRef.current.videoHeight;
      context?.drawImage(videoRef.current, 0, 0);

      canvasRef.current.toBlob((blob) => {
        if (blob) {
          const file = new File([blob], "camera_capture.jpg", {
            type: "image/jpeg",
          });
          onCaptureAction(file);
          stopCamera();
        }
      }, "image/jpeg");
    }
  };

  return (
    <div className="p-4 sm:p-5 bg-slate-50 border-2 border-dashed border-slate-300 rounded-2xl mb-5">
      {!isStreaming ? (
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
          <button
            type="button"
            onClick={startCamera}
            className="flex-1 sm:flex-none px-5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs sm:text-sm font-bold shadow-xs transition cursor-pointer flex items-center justify-center gap-2"
          >
            <span>📷</span>
            <span>Start Camera</span>
          </button>

          <label className="flex-1 sm:flex-none px-5 py-2.5 bg-slate-800 hover:bg-slate-900 text-white rounded-xl text-xs sm:text-sm font-bold shadow-xs transition cursor-pointer flex items-center justify-center gap-2">
            <span>📁</span>
            <span>Upload File Instead</span>
            <input
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => {
                if (e.target.files && e.target.files[0]) {
                  onCaptureAction(e.target.files[0]);
                }
              }}
            />
          </label>
        </div>
      ) : (
        <div className="flex flex-col items-center gap-4">
          <video
            ref={videoRef}
            autoPlay
            playsInline
            muted
            className="w-full max-w-lg rounded-xl border-2 border-slate-300 bg-black shadow-sm object-cover"
          />
          <canvas ref={canvasRef} className="hidden" />

          <div className="flex flex-col sm:flex-row w-full sm:w-auto gap-2.5">
            <button
              type="button"
              onClick={captureImage}
              className="px-5 py-2.5 bg-green-600 hover:bg-green-700 text-white rounded-xl text-xs sm:text-sm font-bold shadow-xs transition cursor-pointer"
            >
              📸 Take Photo & Detect
            </button>
            <button
              type="button"
              onClick={stopCamera}
              className="px-5 py-2.5 bg-red-600 hover:bg-red-700 text-white rounded-xl text-xs sm:text-sm font-bold shadow-xs transition cursor-pointer"
            >
              ✕ Cancel
            </button>
          </div>
        </div>
      )}
    </div>
  );
}