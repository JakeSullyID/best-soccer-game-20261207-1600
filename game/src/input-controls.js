(function () {
  'use strict';

  const VP = window.VP;

  function createInput(canvas) {
    const input = {
      keys: new Set(),
      pressed: new Set(),
      mouse: { x: 640, y: 383, down: false, pressed: false, released: false, downAt: 0 },
    };

    function updateMouse(event) {
      const rect = canvas.getBoundingClientRect();
      input.mouse.x = ((event.clientX - rect.left) / rect.width) * canvas.width;
      input.mouse.y = ((event.clientY - rect.top) / rect.height) * canvas.height;
    }

    canvas.addEventListener('mousemove', updateMouse);
    canvas.addEventListener('mousedown', (event) => {
      canvas.focus();
      updateMouse(event);
      input.mouse.down = true;
      input.mouse.pressed = true;
      input.mouse.downAt = performance.now();
    });
    window.addEventListener('mouseup', (event) => {
      updateMouse(event);
      if (input.mouse.down) input.mouse.released = true;
      input.mouse.down = false;
    });
    canvas.addEventListener('contextmenu', (event) => event.preventDefault());

    window.addEventListener('keydown', (event) => {
      const code = event.code;
      if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab'].includes(code)) {
        event.preventDefault();
      }
      if (!event.repeat) input.pressed.add(code);
      input.keys.add(code);
    });
    window.addEventListener('keyup', (event) => {
      input.keys.delete(event.code);
    });
    window.addEventListener('blur', () => {
      input.keys.clear();
      input.mouse.down = false;
    });

    return input;
  }

  function movementVector(input) {
    let x = 0;
    let y = 0;
    if (input.keys.has('KeyA') || input.keys.has('ArrowLeft')) x -= 1;
    if (input.keys.has('KeyD') || input.keys.has('ArrowRight')) x += 1;
    if (input.keys.has('KeyW') || input.keys.has('ArrowUp')) y -= 1;
    if (input.keys.has('KeyS') || input.keys.has('ArrowDown')) y += 1;
    const magnitude = Math.hypot(x, y);
    if (magnitude > 0) {
      x /= magnitude;
      y /= magnitude;
    }
    return { x, y, moving: magnitude > 0 };
  }

  function isDown(input, codes) {
    return codes.some((code) => input.keys.has(code));
  }

  function wasPressed(input, codes) {
    return codes.some((code) => input.pressed.has(code));
  }

  function clearFrame(input) {
    input.pressed.clear();
    input.mouse.pressed = false;
    input.mouse.released = false;
  }

  VP.input = { createInput, movementVector, isDown, wasPressed, clearFrame };
})();
