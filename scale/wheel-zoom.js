// A quickly spinning wheel can deliver several notches in a single event.
export function wheelTravel(event, pageHeight, stepped) {
  const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? pageHeight : 1;
  const limit = stepped && event.deltaMode !== 2 ? 960 : 200;
  const pixels = Math.max(-limit, Math.min(limit, event.deltaY * unit));
  return pixels * (event.ctrlKey ? .0044 : .0016);
}

// Browsers report wheel notches in pixels, lines or pages. A precision trackpad often
// starts with small deltas and accelerates into larger ones during the same swipe.
export class WheelZoom {
  target = null;
  position = 0;
  velocity = 0;
  updated = 0;
  firstFrame = false;
  lastInput = -Infinity;
  lastPixelStep = 0;
  precise = false;

  isStepped(event, now) {
    const mode = event.deltaMode, amount = Math.abs(event.deltaY);
    if (!amount) return false;
    const stamp = Number.isFinite(event.timeStamp) ? event.timeStamp : now;
    const gap = stamp - this.lastInput, previous = this.lastPixelStep;
    this.lastInput = stamp; this.lastPixelStep = 0;
    if (event.ctrlKey || Math.abs(event.deltaX) > amount * .15) this.precise = true;
    else if (mode === 1) this.precise = amount < 1;
    else if (mode === 2) this.precise = false;
    else {
      this.lastPixelStep = amount;
      // At low driver sensitivity an individual notch can also be just a few pixels.
      const smallNotch = amount >= 1 && Math.abs(amount - previous) < .02 && gap > 35 && gap < 650;
      this.precise = amount < 14 ? !smallNotch : this.precise && gap >= 0 && gap < 110;
    }
    return !this.precise;
  }

  retarget(displayed, destination, now, continuing) {
    if (continuing && this.target !== null) {
      if (!this.firstFrame) this.advance(now);
    } else {
      this.position = displayed; this.velocity = 0;
      this.updated = now; this.firstFrame = true;
    }
    this.target = destination;
  }

  sample(now) {
    // Several notches can arrive while the browser is still painting the first street
    // view. Start visibly at the displayed width even after a long initial paint.
    if (this.firstFrame && now > this.updated) {
      this.updated = Math.max(this.updated, now - 50);
      this.firstFrame = false;
    }
    return this.advance(now);
  }

  advance(now) {
    if (this.target === null) return this.position;
    // The exact critically damped response gives the same motion at any refresh rate.
    // Anchor it to delivery of the notch so time spent drawing the prior frame is excluded.
    const dt = Math.max(0, (now - this.updated) / 1000), rate = 14;
    this.updated = Math.max(now, this.updated);
    const gap = this.position - this.target, decay = Math.exp(-rate * dt);
    const slope = this.velocity + rate * gap;
    this.position = this.target + (gap + slope * dt) * decay;
    this.velocity = (this.velocity - rate * slope * dt) * decay;
    if (Math.abs(this.target - this.position) < .00012 && Math.abs(this.velocity) < .002) {
      this.position = this.target;
      this.target = null;
      this.velocity = 0;
    }
    return this.position;
  }

  clear() { this.target = null; this.velocity = 0; this.firstFrame = false; }
}
