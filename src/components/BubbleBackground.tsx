/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useRef } from "react";

interface Bubble {
  x: number;
  y: number;
  radius: number;
  speed: number;
  opacity: number;
  color: string;
}

export default function BubbleBackground() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let animationFrameId: number;
    let width = (canvas.width = window.innerWidth);
    let height = (canvas.height = window.innerHeight);

    // Subtle dark colors for bubbles
    const bubbleColors = [
      "rgba(45, 212, 191, ",  // Teal
      "rgba(129, 140, 248, ", // Indigo
      "rgba(147, 51, 234, ",  // Purple
      "rgba(156, 163, 175, "  // Slate Gray
    ];

    const bubbles: Bubble[] = [];
    const count = Math.min(Math.floor((width * height) / 18000), 75); // Density dependent on screen size

    // Mouse tracking for subtle push effect
    const mouse = {
      x: -1000,
      y: -1000,
      radius: 120
    };

    const handleMouseMove = (e: MouseEvent) => {
      mouse.x = e.clientX;
      mouse.y = e.clientY;
    };

    const handleMouseLeave = () => {
      mouse.x = -1000;
      mouse.y = -1000;
    };

    const createBubble = (isInit = false): Bubble => {
      const radius = Math.random() * 22 + 6; // Sizes from 6px to 28px
      const randomColor = bubbleColors[Math.floor(Math.random() * bubbleColors.length)];
      return {
        x: Math.random() * width,
        // If initial, randomize full height, else start just below bottom
        y: isInit ? Math.random() * height : height + 30,
        radius,
        speed: Math.random() * 2.2 + 1.2, // Faster upward speed
        opacity: Math.random() * 0.28 + 0.12, // High visibility opacity
        color: randomColor
      };
    };

    // Initialize bubbles
    for (let i = 0; i < count; i++) {
      bubbles.push(createBubble(true));
    }

    const handleResize = () => {
      if (!canvas) return;
      width = canvas.width = window.innerWidth;
      height = canvas.height = window.innerHeight;
    };

    window.addEventListener("resize", handleResize);
    window.addEventListener("mousemove", handleMouseMove);
    window.addEventListener("mouseleave", handleMouseLeave);

    // Animation Loop
    const animate = () => {
      ctx.clearRect(0, 0, width, height);

      bubbles.forEach((bubble) => {
        // Bubble updates: float upwards
        bubble.y -= bubble.speed;

        // Interaction: push away from mouse
        const dx = bubble.x - mouse.x;
        const dy = bubble.y - mouse.y;
        const distance = Math.sqrt(dx * dx + dy * dy);

        if (distance < mouse.radius) {
          const force = (mouse.radius - distance) / mouse.radius;
          const angle = Math.atan2(dy, dx);
          
          // Gentle displacement push
          bubble.x += Math.cos(angle) * force * 2.5;
          bubble.y += Math.sin(angle) * force * 2.5;
        }

        // Draw bubble
        ctx.beginPath();
        ctx.arc(bubble.x, bubble.y, bubble.radius, 0, Math.PI * 2);
        ctx.fillStyle = `${bubble.color}${bubble.opacity})`;
        ctx.fill();

        // Edge wrapping for bottom-to-top animation
        if (bubble.y + bubble.radius < -10) {
          // Reset at bottom
          const newBubble = createBubble(false);
          bubble.x = newBubble.x;
          bubble.y = newBubble.y;
          bubble.radius = newBubble.radius;
          bubble.speed = newBubble.speed;
          bubble.opacity = newBubble.opacity;
          bubble.color = newBubble.color;
        }

        // Keep inside horizontal boundaries gently
        if (bubble.x < -50) bubble.x = width + 50;
        if (bubble.x > width + 50) bubble.x = -50;
      });

      animationFrameId = requestAnimationFrame(animate);
    };

    animate();

    return () => {
      cancelAnimationFrame(animationFrameId);
      window.removeEventListener("resize", handleResize);
      window.removeEventListener("mousemove", handleMouseMove);
      window.removeEventListener("mouseleave", handleMouseLeave);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      className="fixed inset-0 -z-10 bg-[#050506] pointer-events-none w-full h-full"
      id="bubble-canvas"
    />
  );
}
