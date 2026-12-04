// Astral Chart — input: keyboard and mouse.
// Arrow keys / WASD steer and thrust, E scans, R refuels at a docked station,
// M toggles the star-map view, Space brakes, and a mouse click sets a waypoint.
'use strict';

/** Fresh input state: nothing pressed, no waypoint, no pending actions. */
function makeInput() {
  return {
    left: false,
    right: false,
    thrust: false,
    brake: false,
    scanPressed: false, // set on keydown, consumed by the loop
    refuelPressed: false,
    mapPressed: false,
    mouse: { x: 0, y: 0, clicked: false, clickX: 0, clickY: 0 },
  };
}

const KEYMAP = {
  ArrowLeft: 'left',
  KeyA: 'left',
  ArrowRight: 'right',
  KeyD: 'right',
  ArrowUp: 'thrust',
  KeyW: 'thrust',
  Space: 'brake',
};

/**
 * Wire keyboard and mouse listeners onto the page. `onAction` is called with
 * 'scan' | 'refuel' | 'map' when the player presses E, R or M; clicks are
 * recorded on the input object for the loop to turn into a waypoint.
 */
function bindInput(input, canvas, onAction) {
  window.addEventListener('keydown', (event) => {
    if (event.repeat) return;
    if (event.code === 'KeyE') {
      input.scanPressed = true;
      if (onAction) onAction('scan');
      event.preventDefault();
      return;
    }
    if (event.code === 'KeyR') {
      input.refuelPressed = true;
      if (onAction) onAction('refuel');
      event.preventDefault();
      return;
    }
    if (event.code === 'KeyM') {
      if (onAction) onAction('map');
      event.preventDefault();
      return;
    }
    if (event.code === 'Enter' || event.code === 'KeyP') {
      if (onAction) onAction('restart');
      return;
    }
    const field = KEYMAP[event.code];
    if (field) {
      input[field] = true;
      event.preventDefault();
    }
  });

  window.addEventListener('keyup', (event) => {
    const field = KEYMAP[event.code];
    if (field) input[field] = false;
  });

  window.addEventListener('blur', () => {
    input.left = false;
    input.right = false;
    input.thrust = false;
    input.brake = false;
  });

  canvas.addEventListener('mousedown', (event) => {
    const rect = canvas.getBoundingClientRect();
    input.mouse.x = event.clientX - rect.left;
    input.mouse.y = event.clientY - rect.top;
    input.mouse.clicked = true;
    input.mouse.clickX = input.mouse.x;
    input.mouse.clickY = input.mouse.y;
  });

  canvas.addEventListener('mousemove', (event) => {
    const rect = canvas.getBoundingClientRect();
    input.mouse.x = event.clientX - rect.left;
    input.mouse.y = event.clientY - rect.top;
  });

  // The mouse wheel zooms the view in and out.
  canvas.addEventListener('wheel', (event) => {
    if (onAction) onAction(event.deltaY > 0 ? 'zoomOut' : 'zoomIn');
    event.preventDefault();
  }, { passive: false });
}
