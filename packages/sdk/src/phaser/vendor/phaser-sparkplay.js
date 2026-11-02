// \0rolldown/runtime.js
var e = (e, t) => () => (t || (e((t = { exports: {} }).exports, t, t.exports), e = null), t.exports), t = /* @__PURE__ */ e((() => {
	typeof HTMLVideoElement < "u" && !("requestVideoFrameCallback" in HTMLVideoElement.prototype) && "getVideoPlaybackQuality" in HTMLVideoElement.prototype && (HTMLVideoElement.prototype._rvfcpolyfillmap = {}, HTMLVideoElement.prototype.requestVideoFrameCallback = function(e) {
		let t = performance.now(), n = this.getVideoPlaybackQuality(), r = this.mozPresentedFrames || this.mozPaintedFrames || n.totalVideoFrames - n.droppedVideoFrames, i = (a, o) => {
			let s = this.getVideoPlaybackQuality(), c = this.mozPresentedFrames || this.mozPaintedFrames || s.totalVideoFrames - s.droppedVideoFrames;
			if (c > r) {
				let r = this.mozFrameDelay || s.totalFrameDelay - n.totalFrameDelay || 0, i = o - a;
				e(o, {
					presentationTime: o + r * 1e3,
					expectedDisplayTime: o + i,
					width: this.videoWidth,
					height: this.videoHeight,
					mediaTime: Math.max(0, this.currentTime || 0) + i / 1e3,
					presentedFrames: c,
					processingDuration: r
				}), delete this._rvfcpolyfillmap[t];
			} else this._rvfcpolyfillmap[t] = requestAnimationFrame((e) => i(o, e));
		};
		return this._rvfcpolyfillmap[t] = requestAnimationFrame((e) => i(t, e)), t;
	}, HTMLVideoElement.prototype.cancelVideoFrameCallback = function(e) {
		cancelAnimationFrame(this._rvfcpolyfillmap[e]), delete this._rvfcpolyfillmap[e];
	});
})), n = /* @__PURE__ */ e(((e, t) => {
	t.exports = {
		SKIP_CHECK: -1,
		NORMAL: 0,
		ADD: 1,
		MULTIPLY: 2,
		SCREEN: 3,
		OVERLAY: 4,
		DARKEN: 5,
		LIGHTEN: 6,
		COLOR_DODGE: 7,
		COLOR_BURN: 8,
		HARD_LIGHT: 9,
		SOFT_LIGHT: 10,
		DIFFERENCE: 11,
		EXCLUSION: 12,
		HUE: 13,
		SATURATION: 14,
		COLOR: 15,
		LUMINOSITY: 16,
		ERASE: 17,
		SOURCE_IN: 18,
		SOURCE_OUT: 19,
		SOURCE_ATOP: 20,
		DESTINATION_OVER: 21,
		DESTINATION_IN: 22,
		DESTINATION_OUT: 23,
		DESTINATION_ATOP: 24,
		LIGHTER: 25,
		COPY: 26,
		XOR: 27
	};
})), r = /* @__PURE__ */ e(((e, t) => {
	t.exports = {
		DEFAULT: 0,
		LINEAR: 0,
		NEAREST: 1
	};
})), i = /* @__PURE__ */ e(((e, t) => {
	t.exports = {
		VERSION: "3.90.0",
		LOG_VERSION: "v390",
		BlendModes: n(),
		ScaleModes: r(),
		AUTO: 0,
		CANVAS: 1,
		WEBGL: 2,
		HEADLESS: 3,
		FOREVER: -1,
		NONE: 4,
		UP: 5,
		DOWN: 6,
		LEFT: 7,
		RIGHT: 8
	};
})), a = /* @__PURE__ */ e(((e, t) => {
	t.exports = function(e) {
		if (!e || typeof e != "object" || e.nodeType || e === e.window) return !1;
		try {
			if (e.constructor && !{}.hasOwnProperty.call(e.constructor.prototype, "isPrototypeOf")) return !1;
		} catch {
			return !1;
		}
		return !0;
	};
})), o = /* @__PURE__ */ e(((e, t) => {
	var n = a(), r = function() {
		var e, t, i, a, o, s, c = arguments[0] || {}, l = 1, u = arguments.length, d = !1;
		for (typeof c == "boolean" && (d = c, c = arguments[1] || {}, l = 2), u === l && (c = this, --l); l < u; l++) if ((e = arguments[l]) != null) for (t in e) i = c[t], a = e[t], c !== a && (d && a && (n(a) || (o = Array.isArray(a))) ? (o ? (o = !1, s = i && Array.isArray(i) ? i : []) : s = i && n(i) ? i : {}, c[t] = r(d, s, a)) : a !== void 0 && (c[t] = a));
		return c;
	};
	t.exports = r;
})), s = /* @__PURE__ */ e(((e, t) => {
	t.exports = function(e, t, n) {
		return Math.max(t, Math.min(n, e));
	};
})), c = /* @__PURE__ */ e(((e, t) => {
	function n(e) {
		return !!e.get && typeof e.get == "function" || !!e.set && typeof e.set == "function";
	}
	function r(e, t, r) {
		var i = r ? e[t] : Object.getOwnPropertyDescriptor(e, t);
		return !r && i.value && typeof i.value == "object" && (i = i.value), i && n(i) ? (i.enumerable === void 0 && (i.enumerable = !0), i.configurable === void 0 && (i.configurable = !0), i) : !1;
	}
	function i(e, t) {
		var n = Object.getOwnPropertyDescriptor(e, t);
		return n ? (n.value && typeof n.value == "object" && (n = n.value), n.configurable === !1) : !1;
	}
	function a(e, t, n, a) {
		for (var o in t) if (t.hasOwnProperty(o)) {
			var c = r(t, o, n);
			if (c !== !1) {
				if (i((a || e).prototype, o)) {
					if (s.ignoreFinals) continue;
					throw Error("cannot override final property '" + o + "', set Class.ignoreFinals = true to skip");
				}
				Object.defineProperty(e.prototype, o, c);
			} else e.prototype[o] = t[o];
		}
	}
	function o(e, t) {
		if (t) {
			Array.isArray(t) || (t = [t]);
			for (var n = 0; n < t.length; n++) a(e, t[n].prototype || t[n]);
		}
	}
	function s(e) {
		e ||= {};
		var t, n;
		if (e.initialize) {
			if (typeof e.initialize != "function") throw Error("initialize must be a function");
			t = e.initialize, delete e.initialize;
		} else if (e.Extends) {
			var r = e.Extends;
			t = function() {
				r.apply(this, arguments);
			};
		} else t = function() {};
		e.Extends ? (t.prototype = Object.create(e.Extends.prototype), t.prototype.constructor = t, n = e.Extends, delete e.Extends) : t.prototype.constructor = t;
		var i = null;
		return e.Mixins && (i = e.Mixins, delete e.Mixins), o(t, i), a(t, e, !0, n), t;
	}
	s.extend = a, s.mixin = o, s.ignoreFinals = !1, t.exports = s;
})), l = /* @__PURE__ */ e(((e, t) => {
	t.exports = "add";
})), u = /* @__PURE__ */ e(((e, t) => {
	t.exports = "animationcomplete";
})), d = /* @__PURE__ */ e(((e, t) => {
	t.exports = "animationcomplete-";
})), f = /* @__PURE__ */ e(((e, t) => {
	t.exports = "animationrepeat";
})), p = /* @__PURE__ */ e(((e, t) => {
	t.exports = "animationrestart";
})), m = /* @__PURE__ */ e(((e, t) => {
	t.exports = "animationstart";
})), h = /* @__PURE__ */ e(((e, t) => {
	t.exports = "animationstop";
})), g = /* @__PURE__ */ e(((e, t) => {
	t.exports = "animationupdate";
})), _ = /* @__PURE__ */ e(((e, t) => {
	t.exports = "pauseall";
})), v = /* @__PURE__ */ e(((e, t) => {
	t.exports = "remove";
})), y = /* @__PURE__ */ e(((e, t) => {
	t.exports = "resumeall";
})), b = /* @__PURE__ */ e(((e, t) => {
	t.exports = {
		ADD_ANIMATION: l(),
		ANIMATION_COMPLETE: u(),
		ANIMATION_COMPLETE_KEY: d(),
		ANIMATION_REPEAT: f(),
		ANIMATION_RESTART: p(),
		ANIMATION_START: m(),
		ANIMATION_STOP: h(),
		ANIMATION_UPDATE: g(),
		PAUSE_ALL: _(),
		REMOVE_ANIMATION: v(),
		RESUME_ALL: y()
	};
})), x = /* @__PURE__ */ e(((e, t) => {
	t.exports = function(e, t, n) {
		if (!t.length) return NaN;
		if (t.length === 1) return t[0];
		var r = 1, i, a;
		if (n) {
			if (e < t[0][n]) return t[0];
			for (; t[r][n] < e;) r++;
		} else for (; t[r] < e;) r++;
		return r > t.length && (r = t.length), n ? (i = t[r - 1][n], a = t[r][n], a - e <= e - i ? t[r] : t[r - 1]) : (i = t[r - 1], a = t[r], a - e <= e - i ? a : i);
	};
})), S = /* @__PURE__ */ e(((e, t) => {
	t.exports = new (c())({
		initialize: function(e, t, n, r, i) {
			i === void 0 && (i = !1), this.textureKey = e, this.textureFrame = t, this.index = n, this.frame = r, this.isFirst = !1, this.isLast = !1, this.prevFrame = null, this.nextFrame = null, this.duration = 0, this.progress = 0, this.isKeyFrame = i;
		},
		toJSON: function() {
			return {
				key: this.textureKey,
				frame: this.textureFrame,
				duration: this.duration,
				keyframe: this.isKeyFrame
			};
		},
		destroy: function() {
			this.frame = void 0;
		}
	});
})), C = /* @__PURE__ */ e(((e, t) => {
	t.exports = function(e, t, n, r) {
		if (!e && !r || typeof e == "number") return n;
		if (e && e.hasOwnProperty(t)) return e[t];
		if (r && r.hasOwnProperty(t)) return r[t];
		if (t.indexOf(".") !== -1) {
			for (var i = t.split("."), a = e, o = r, s = n, c = n, l = !0, u = !0, d = 0; d < i.length; d++) a && a.hasOwnProperty(i[d]) ? (s = a[i[d]], a = a[i[d]]) : l = !1, o && o.hasOwnProperty(i[d]) ? (c = o[i[d]], o = o[i[d]]) : u = !1;
			return l ? s : u ? c : n;
		}
		return n;
	};
})), w = /* @__PURE__ */ e(((e, t) => {
	t.exports = function(e) {
		var t = /\D/g;
		return e.sort(function(e, n) {
			return parseInt(e.replace(t, ""), 10) - parseInt(n.replace(t, ""), 10);
		}), e;
	};
})), T = /* @__PURE__ */ e(((e, t) => {
	var n = s(), r = c(), i = b(), a = x(), o = S(), l = C(), u = w();
	t.exports = new r({
		initialize: function(e, t, n) {
			this.manager = e, this.key = t, this.type = "frame", this.frames = this.getFrames(e.textureManager, l(n, "frames", []), l(n, "defaultTextureKey", null), l(n, "sortFrames", !0)), this.frameRate = l(n, "frameRate", null), this.duration = l(n, "duration", null), this.msPerFrame, this.skipMissedFrames = l(n, "skipMissedFrames", !0), this.delay = l(n, "delay", 0), this.repeat = l(n, "repeat", 0), this.repeatDelay = l(n, "repeatDelay", 0), this.yoyo = l(n, "yoyo", !1), this.showBeforeDelay = l(n, "showBeforeDelay", !1), this.showOnStart = l(n, "showOnStart", !1), this.hideOnComplete = l(n, "hideOnComplete", !1), this.randomFrame = l(n, "randomFrame", !1), this.paused = !1, this.calculateDuration(this, this.getTotalFrames(), this.duration, this.frameRate), this.manager.on && (this.manager.on(i.PAUSE_ALL, this.pause, this), this.manager.on(i.RESUME_ALL, this.resume, this));
		},
		getTotalFrames: function() {
			return this.frames.length;
		},
		calculateDuration: function(e, t, n, r) {
			n === null && r === null ? (e.frameRate = 24, e.duration = 24 / t * 1e3) : n && r === null ? (e.duration = n, e.frameRate = t / (n / 1e3)) : (e.frameRate = r, e.duration = t / r * 1e3), e.msPerFrame = 1e3 / e.frameRate;
		},
		addFrame: function(e) {
			return this.addFrameAt(this.frames.length, e);
		},
		addFrameAt: function(e, t) {
			var n = this.getFrames(this.manager.textureManager, t);
			if (n.length > 0) {
				if (e === 0) this.frames = n.concat(this.frames);
				else if (e === this.frames.length) this.frames = this.frames.concat(n);
				else {
					var r = this.frames.slice(0, e), i = this.frames.slice(e);
					this.frames = r.concat(n, i);
				}
				this.updateFrameSequence();
			}
			return this;
		},
		checkFrame: function(e) {
			return e >= 0 && e < this.frames.length;
		},
		getFirstTick: function(e) {
			e.accumulator = 0, e.nextTick = e.frameRate === e.currentAnim.frameRate && e.currentFrame.duration || e.msPerFrame;
		},
		getFrameAt: function(e) {
			return this.frames[e];
		},
		getFrames: function(e, t, n, r) {
			r === void 0 && (r = !0);
			var i = [], a, s, c = 1, d, f;
			if (typeof t == "string") {
				if (f = t, !e.exists(f)) return console.warn("Texture \"%s\" not found", f), i;
				var p = e.get(f).getFrameNames();
				r && u(p), t = [], p.forEach(function(e) {
					t.push({
						key: f,
						frame: e
					});
				});
			}
			if (!Array.isArray(t) || t.length === 0) return i;
			for (d = 0; d < t.length; d++) {
				var m = t[d], h = l(m, "key", n);
				if (h) {
					var g = l(m, "frame", 0), _ = e.getFrame(h, g);
					_ ? (s = new o(h, g, c, _), s.duration = l(m, "duration", 0), s.isFirst = !a, a && (a.nextFrame = s, s.prevFrame = a), i.push(s), a = s, c++) : console.warn("Texture \"%s\" not found", h);
				}
			}
			if (i.length > 0) {
				s.isLast = !0, s.nextFrame = i[0], i[0].prevFrame = s;
				var v = 1 / (i.length - 1);
				for (d = 0; d < i.length; d++) i[d].progress = d * v;
			}
			return i;
		},
		getNextTick: function(e) {
			e.accumulator -= e.nextTick, e.nextTick = e.frameRate === e.currentAnim.frameRate && e.currentFrame.duration || e.msPerFrame;
		},
		getFrameByProgress: function(e) {
			return e = n(e, 0, 1), a(e, this.frames, "progress");
		},
		nextFrame: function(e) {
			var t = e.currentFrame;
			t.isLast ? e.yoyo ? this.handleYoyoFrame(e, !1) : e.repeatCounter > 0 ? e.inReverse && e.forward ? e.forward = !1 : this.repeatAnimation(e) : e.complete() : this.updateAndGetNextTick(e, t.nextFrame);
		},
		handleYoyoFrame: function(e, t) {
			if (t ||= !1, e.inReverse === !t && e.repeatCounter > 0) (e.repeatDelay === 0 || e.pendingRepeat) && (e.forward = t), this.repeatAnimation(e);
			else if (e.inReverse !== t && e.repeatCounter === 0) e.complete();
			else {
				e.forward = t;
				var n = t ? e.currentFrame.nextFrame : e.currentFrame.prevFrame;
				this.updateAndGetNextTick(e, n);
			}
		},
		getLastFrame: function() {
			return this.frames[this.frames.length - 1];
		},
		previousFrame: function(e) {
			var t = e.currentFrame;
			t.isFirst ? e.yoyo ? this.handleYoyoFrame(e, !0) : e.repeatCounter > 0 ? (e.inReverse && !e.forward || (e.forward = !0), this.repeatAnimation(e)) : e.complete() : this.updateAndGetNextTick(e, t.prevFrame);
		},
		updateAndGetNextTick: function(e, t) {
			e.setCurrentFrame(t), this.getNextTick(e);
		},
		removeFrame: function(e) {
			var t = this.frames.indexOf(e);
			return t !== -1 && this.removeFrameAt(t), this;
		},
		removeFrameAt: function(e) {
			return this.frames.splice(e, 1), this.updateFrameSequence(), this;
		},
		repeatAnimation: function(e) {
			if (e._pendingStop === 2) {
				if (e._pendingStopValue === 0) return e.stop();
				e._pendingStopValue--;
			}
			e.repeatDelay > 0 && !e.pendingRepeat ? (e.pendingRepeat = !0, e.accumulator -= e.nextTick, e.nextTick += e.repeatDelay) : (e.repeatCounter--, e.forward ? e.setCurrentFrame(e.currentFrame.nextFrame) : e.setCurrentFrame(e.currentFrame.prevFrame), e.isPlaying && (this.getNextTick(e), e.handleRepeat()));
		},
		toJSON: function() {
			var e = {
				key: this.key,
				type: this.type,
				frames: [],
				frameRate: this.frameRate,
				duration: this.duration,
				skipMissedFrames: this.skipMissedFrames,
				delay: this.delay,
				repeat: this.repeat,
				repeatDelay: this.repeatDelay,
				yoyo: this.yoyo,
				showBeforeDelay: this.showBeforeDelay,
				showOnStart: this.showOnStart,
				randomFrame: this.randomFrame,
				hideOnComplete: this.hideOnComplete
			};
			return this.frames.forEach(function(t) {
				e.frames.push(t.toJSON());
			}), e;
		},
		updateFrameSequence: function() {
			for (var e = this.frames.length, t = 1 / (e - 1), n, r = 0; r < e; r++) n = this.frames[r], n.index = r + 1, n.isFirst = !1, n.isLast = !1, n.progress = r * t, r === 0 ? (n.isFirst = !0, e === 1 ? (n.isLast = !0, n.nextFrame = n, n.prevFrame = n) : (n.isLast = !1, n.prevFrame = this.frames[e - 1], n.nextFrame = this.frames[r + 1])) : r === e - 1 && e > 1 ? (n.isLast = !0, n.prevFrame = this.frames[e - 2], n.nextFrame = this.frames[0]) : e > 1 && (n.prevFrame = this.frames[r - 1], n.nextFrame = this.frames[r + 1]);
			return this;
		},
		pause: function() {
			return this.paused = !0, this;
		},
		resume: function() {
			return this.paused = !1, this;
		},
		destroy: function() {
			this.manager.off && (this.manager.off(i.PAUSE_ALL, this.pause, this), this.manager.off(i.RESUME_ALL, this.resume, this)), this.manager.remove(this.key);
			for (var e = 0; e < this.frames.length; e++) this.frames[e].destroy();
			this.frames = [], this.manager = null;
		}
	});
})), E = /* @__PURE__ */ e(((e, t) => {
	t.exports = new (c())({
		initialize: function(e) {
			this.entries = {}, this.size = 0, this.setAll(e);
		},
		setAll: function(e) {
			if (Array.isArray(e)) for (var t = 0; t < e.length; t++) this.set(e[t][0], e[t][1]);
			return this;
		},
		set: function(e, t) {
			return this.has(e) || this.size++, this.entries[e] = t, this;
		},
		get: function(e) {
			if (this.has(e)) return this.entries[e];
		},
		getArray: function() {
			var e = [], t = this.entries;
			for (var n in t) e.push(t[n]);
			return e;
		},
		has: function(e) {
			return this.entries.hasOwnProperty(e);
		},
		delete: function(e) {
			return this.has(e) && (delete this.entries[e], this.size--), this;
		},
		clear: function() {
			return Object.keys(this.entries).forEach(function(e) {
				delete this.entries[e];
			}, this), this.size = 0, this;
		},
		keys: function() {
			return Object.keys(this.entries);
		},
		values: function() {
			var e = [], t = this.entries;
			for (var n in t) e.push(t[n]);
			return e;
		},
		dump: function() {
			var e = this.entries;
			for (var t in console.group("Map"), e) console.log(t, e[t]);
			console.groupEnd();
		},
		each: function(e) {
			var t = this.entries;
			for (var n in t) if (e(n, t[n]) === !1) break;
			return this;
		},
		contains: function(e) {
			var t = this.entries;
			for (var n in t) if (t[n] === e) return !0;
			return !1;
		},
		merge: function(e, t) {
			t === void 0 && (t = !1);
			var n = this.entries, r = e.entries;
			for (var i in r) n.hasOwnProperty(i) && t ? n[i] = r[i] : this.set(i, r[i]);
			return this;
		}
	});
})), D = /* @__PURE__ */ e(((e, t) => {
	var n = Object.prototype.hasOwnProperty, r = "~";
	function i() {}
	Object.create && (i.prototype = Object.create(null), new i().__proto__ || (r = !1));
	function a(e, t, n) {
		this.fn = e, this.context = t, this.once = n || !1;
	}
	function o(e, t, n, i, o) {
		if (typeof n != "function") throw TypeError("The listener must be a function");
		var s = new a(n, i || e, o), c = r ? r + t : t;
		return e._events[c] ? e._events[c].fn ? e._events[c] = [e._events[c], s] : e._events[c].push(s) : (e._events[c] = s, e._eventsCount++), e;
	}
	function s(e, t) {
		--e._eventsCount === 0 ? e._events = new i() : delete e._events[t];
	}
	function c() {
		this._events = new i(), this._eventsCount = 0;
	}
	c.prototype.eventNames = function() {
		var e = [], t, i;
		if (this._eventsCount === 0) return e;
		for (i in t = this._events) n.call(t, i) && e.push(r ? i.slice(1) : i);
		return Object.getOwnPropertySymbols ? e.concat(Object.getOwnPropertySymbols(t)) : e;
	}, c.prototype.listeners = function(e) {
		var t = r ? r + e : e, n = this._events[t];
		if (!n) return [];
		if (n.fn) return [n.fn];
		for (var i = 0, a = n.length, o = Array(a); i < a; i++) o[i] = n[i].fn;
		return o;
	}, c.prototype.listenerCount = function(e) {
		var t = r ? r + e : e, n = this._events[t];
		return n ? n.fn ? 1 : n.length : 0;
	}, c.prototype.emit = function(e, t, n, i, a, o) {
		var s = r ? r + e : e;
		if (!this._events[s]) return !1;
		var c = this._events[s], l = arguments.length, u, d;
		if (c.fn) {
			switch (c.once && this.removeListener(e, c.fn, void 0, !0), l) {
				case 1: return c.fn.call(c.context), !0;
				case 2: return c.fn.call(c.context, t), !0;
				case 3: return c.fn.call(c.context, t, n), !0;
				case 4: return c.fn.call(c.context, t, n, i), !0;
				case 5: return c.fn.call(c.context, t, n, i, a), !0;
				case 6: return c.fn.call(c.context, t, n, i, a, o), !0;
			}
			for (d = 1, u = Array(l - 1); d < l; d++) u[d - 1] = arguments[d];
			c.fn.apply(c.context, u);
		} else {
			var f = c.length, p;
			for (d = 0; d < f; d++) switch (c[d].once && this.removeListener(e, c[d].fn, void 0, !0), l) {
				case 1:
					c[d].fn.call(c[d].context);
					break;
				case 2:
					c[d].fn.call(c[d].context, t);
					break;
				case 3:
					c[d].fn.call(c[d].context, t, n);
					break;
				case 4:
					c[d].fn.call(c[d].context, t, n, i);
					break;
				default:
					if (!u) for (p = 1, u = Array(l - 1); p < l; p++) u[p - 1] = arguments[p];
					c[d].fn.apply(c[d].context, u);
			}
		}
		return !0;
	}, c.prototype.on = function(e, t, n) {
		return o(this, e, t, n, !1);
	}, c.prototype.once = function(e, t, n) {
		return o(this, e, t, n, !0);
	}, c.prototype.removeListener = function(e, t, n, i) {
		var a = r ? r + e : e;
		if (!this._events[a]) return this;
		if (!t) return s(this, a), this;
		var o = this._events[a];
		if (o.fn) o.fn !== t || i && !o.once || n && o.context !== n || s(this, a);
		else {
			for (var c = 0, l = [], u = o.length; c < u; c++) (o[c].fn !== t || i && !o[c].once || n && o[c].context !== n) && l.push(o[c]);
			l.length ? this._events[a] = l.length === 1 ? l[0] : l : s(this, a);
		}
		return this;
	}, c.prototype.removeAllListeners = function(e) {
		var t;
		return e ? (t = r ? r + e : e, this._events[t] && s(this, t)) : (this._events = new i(), this._eventsCount = 0), this;
	}, c.prototype.off = c.prototype.removeListener, c.prototype.addListener = c.prototype.on, c.prefixed = r, c.EventEmitter = c, t !== void 0 && (t.exports = c);
})), O = /* @__PURE__ */ e(((e, t) => {
	t.exports = "blur";
})), k = /* @__PURE__ */ e(((e, t) => {
	t.exports = "boot";
})), A = /* @__PURE__ */ e(((e, t) => {
	t.exports = "contextlost";
})), j = /* @__PURE__ */ e(((e, t) => {
	t.exports = "destroy";
})), M = /* @__PURE__ */ e(((e, t) => {
	t.exports = "focus";
})), N = /* @__PURE__ */ e(((e, t) => {
	t.exports = "hidden";
})), P = /* @__PURE__ */ e(((e, t) => {
	t.exports = "pause";
})), F = /* @__PURE__ */ e(((e, t) => {
	t.exports = "postrender";
})), ee = /* @__PURE__ */ e(((e, t) => {
	t.exports = "poststep";
})), te = /* @__PURE__ */ e(((e, t) => {
	t.exports = "prerender";
})), ne = /* @__PURE__ */ e(((e, t) => {
	t.exports = "prestep";
})), I = /* @__PURE__ */ e(((e, t) => {
	t.exports = "ready";
})), L = /* @__PURE__ */ e(((e, t) => {
	t.exports = "resume";
})), R = /* @__PURE__ */ e(((e, t) => {
	t.exports = "step";
})), z = /* @__PURE__ */ e(((e, t) => {
	t.exports = "systemready";
})), re = /* @__PURE__ */ e(((e, t) => {
	t.exports = "visible";
})), B = /* @__PURE__ */ e(((e, t) => {
	t.exports = {
		BLUR: O(),
		BOOT: k(),
		CONTEXT_LOST: A(),
		DESTROY: j(),
		FOCUS: M(),
		HIDDEN: N(),
		PAUSE: P(),
		POST_RENDER: F(),
		POST_STEP: ee(),
		PRE_RENDER: te(),
		PRE_STEP: ne(),
		READY: I(),
		RESUME: L(),
		STEP: R(),
		SYSTEM_READY: z(),
		VISIBLE: re()
	};
})), V = /* @__PURE__ */ e(((e, t) => {
	t.exports = function(e, t, n) {
		var r = typeof e;
		return !e || r === "number" || r === "string" ? n : e.hasOwnProperty(t) && e[t] !== void 0 ? e[t] : n;
	};
})), H = /* @__PURE__ */ e(((e, t) => {
	t.exports = {
		PI2: Math.PI * 2,
		TAU: Math.PI * .5,
		EPSILON: 1e-6,
		DEG_TO_RAD: Math.PI / 180,
		RAD_TO_DEG: 180 / Math.PI,
		RND: null,
		MIN_SAFE_INTEGER: -(2 ** 53 - 1) || -9007199254740991,
		MAX_SAFE_INTEGER: 2 ** 53 - 1 || 9007199254740991
	};
})), ie = /* @__PURE__ */ e(((e, t) => {
	t.exports = function(e, t, n, r) {
		var i = [], a, o = !1;
		if ((n || r) && (o = !0, n ||= "", r ||= ""), t < e) for (a = e; a >= t; a--) o ? i.push(n + a.toString() + r) : i.push(a);
		else for (a = e; a <= t; a++) o ? i.push(n + a.toString() + r) : i.push(a);
		return i;
	};
})), ae = /* @__PURE__ */ e(((e, t) => {
	t.exports = function(e, t, n, r) {
		t === void 0 && (t = 0), n === void 0 && (n = " "), r === void 0 && (r = 3), e = e.toString();
		var i = 0;
		if (t + 1 >= e.length) switch (r) {
			case 1:
				e = Array(t + 1 - e.length).join(n) + e;
				break;
			case 3:
				var a = Math.ceil((i = t - e.length) / 2), o = i - a;
				e = Array(o + 1).join(n) + e + Array(a + 1).join(n);
				break;
			default: e += Array(t + 1 - e.length).join(n);
		}
		return e;
	};
})), oe = /* @__PURE__ */ e(((e, t) => {
	var n = T(), r = c(), i = E(), a = D(), o = b(), s = B(), l = V(), u = C(), d = H(), f = ie(), p = ae();
	t.exports = new r({
		Extends: a,
		initialize: function(e) {
			a.call(this), this.game = e, this.textureManager = null, this.globalTimeScale = 1, this.anims = new i(), this.mixes = new i(), this.paused = !1, this.name = "AnimationManager", e.events.once(s.BOOT, this.boot, this);
		},
		boot: function() {
			this.textureManager = this.game.textures, this.game.events.once(s.DESTROY, this.destroy, this);
		},
		addMix: function(e, t, n) {
			var r = this.anims, i = this.mixes, a = typeof e == "string" ? e : e.key, o = typeof t == "string" ? t : t.key;
			if (r.has(a) && r.has(o)) {
				var s = i.get(a);
				s ||= {}, s[o] = n, i.set(a, s);
			}
			return this;
		},
		removeMix: function(e, t) {
			var n = this.mixes, r = typeof e == "string" ? e : e.key, i = n.get(r);
			if (i) {
				if (t) {
					var a = typeof t == "string" ? t : t.key;
					i.hasOwnProperty(a) && delete i[a];
				} else t || n.delete(r);
			}
			return this;
		},
		getMix: function(e, t) {
			var n = this.mixes, r = typeof e == "string" ? e : e.key, i = typeof t == "string" ? t : t.key, a = n.get(r);
			return a && a.hasOwnProperty(i) ? a[i] : 0;
		},
		add: function(e, t) {
			return this.anims.has(e) ? (console.warn("Animation key exists: " + e), this) : (t.key = e, this.anims.set(e, t), this.emit(o.ADD_ANIMATION, e, t), this);
		},
		exists: function(e) {
			return this.anims.has(e);
		},
		createFromAseprite: function(e, t, n) {
			var r = [], i = this.game.cache.json.get(e);
			if (!i) return console.warn("No Aseprite data found for: " + e), r;
			var a = this, o = u(i, "meta", null), s = u(i, "frames", null);
			return o && s && u(o, "frameTags", []).forEach(function(i) {
				var o = [], c = l(i, "name", null), u = l(i, "from", 0), f = l(i, "to", 0), p = l(i, "direction", "forward");
				if (c && (!t || t && t.indexOf(c) > -1)) {
					for (var m = 0, h = u; h <= f; h++) {
						var g = h.toString(), _ = s[g];
						if (_) {
							var v = l(_, "duration", d.MAX_SAFE_INTEGER);
							o.push({
								key: e,
								frame: g,
								duration: v
							}), m += v;
						}
					}
					p === "reverse" && (o = o.reverse());
					var y = {
						key: c,
						frames: o,
						duration: m,
						yoyo: p === "pingpong"
					}, b;
					n ? n.anims && (b = n.anims.create(y)) : b = a.create(y), b && r.push(b);
				}
			}), r;
		},
		create: function(e) {
			var t = e.key, r = !1;
			return t && (r = this.get(t), r ? console.warn("AnimationManager key already exists: " + t) : (r = new n(this, t, e), this.anims.set(t, r), this.emit(o.ADD_ANIMATION, t, r))), r;
		},
		fromJSON: function(e, t) {
			t === void 0 && (t = !1), t && this.anims.clear(), typeof e == "string" && (e = JSON.parse(e));
			var n = [];
			if (e.hasOwnProperty("anims") && Array.isArray(e.anims)) {
				for (var r = 0; r < e.anims.length; r++) n.push(this.create(e.anims[r]));
				e.hasOwnProperty("globalTimeScale") && (this.globalTimeScale = e.globalTimeScale);
			} else e.hasOwnProperty("key") && e.type === "frame" && n.push(this.create(e));
			return n;
		},
		generateFrameNames: function(e, t) {
			var n = u(t, "prefix", ""), r = u(t, "start", 0), i = u(t, "end", 0), a = u(t, "suffix", ""), o = u(t, "zeroPad", 0), s = u(t, "outputArray", []), c = u(t, "frames", !1);
			if (!this.textureManager.exists(e)) return console.warn("Texture \"%s\" not found", e), s;
			var l = this.textureManager.get(e);
			if (!l) return s;
			var d;
			if (t) for (c ||= f(r, i), d = 0; d < c.length; d++) {
				var m = n + p(c[d], o, "0", 1) + a;
				l.has(m) ? s.push({
					key: e,
					frame: m
				}) : console.warn("Frame \"%s\" not found in texture \"%s\"", m, e);
			}
			else for (c = l.getFrameNames(), d = 0; d < c.length; d++) s.push({
				key: e,
				frame: c[d]
			});
			return s;
		},
		generateFrameNumbers: function(e, t) {
			var n = u(t, "start", 0), r = u(t, "end", -1), i = u(t, "first", !1), a = u(t, "outputArray", []), o = u(t, "frames", !1);
			if (!this.textureManager.exists(e)) return console.warn("Texture \"%s\" not found", e), a;
			var s = this.textureManager.get(e);
			if (!s) return a;
			i && s.has(i) && a.push({
				key: e,
				frame: i
			}), o ||= (r === -1 && (r = s.frameTotal - 2), f(n, r));
			for (var c = 0; c < o.length; c++) {
				var l = o[c];
				s.has(l) ? a.push({
					key: e,
					frame: l
				}) : console.warn("Frame \"%s\" not found in texture \"%s\"", l, e);
			}
			return a;
		},
		get: function(e) {
			return this.anims.get(e);
		},
		getAnimsFromTexture: function(e) {
			for (var t = this.textureManager.get(e).key, n = this.anims.getArray(), r = [], i = 0; i < n.length; i++) for (var a = n[i], o = a.frames, s = 0; s < o.length; s++) if (o[s].textureKey === t) {
				r.push(a.key);
				break;
			}
			return r;
		},
		pauseAll: function() {
			return this.paused || (this.paused = !0, this.emit(o.PAUSE_ALL)), this;
		},
		play: function(e, t) {
			Array.isArray(t) || (t = [t]);
			for (var n = 0; n < t.length; n++) t[n].anims.play(e);
			return this;
		},
		staggerPlay: function(e, t, n, r) {
			n === void 0 && (n = 0), r === void 0 && (r = !0), Array.isArray(t) || (t = [t]);
			var i = t.length;
			r || i--;
			for (var a = 0; a < t.length; a++) {
				var o = n < 0 ? Math.abs(n) * (i - a) : n * a;
				t[a].anims.playAfterDelay(e, o);
			}
			return this;
		},
		remove: function(e) {
			var t = this.get(e);
			return t && (this.emit(o.REMOVE_ANIMATION, e, t), this.anims.delete(e), this.removeMix(e)), t;
		},
		resumeAll: function() {
			return this.paused && (this.paused = !1, this.emit(o.RESUME_ALL)), this;
		},
		toJSON: function(e) {
			var t = {
				anims: [],
				globalTimeScale: this.globalTimeScale
			};
			return e !== void 0 && e !== "" ? t.anims.push(this.anims.get(e).toJSON()) : this.anims.each(function(e, n) {
				t.anims.push(n.toJSON());
			}), t;
		},
		destroy: function() {
			this.anims.clear(), this.mixes.clear(), this.textureManager = null, this.game = null;
		}
	});
})), se = /* @__PURE__ */ e(((e, t) => {
	t.exports = function(e, t) {
		return Math.floor(Math.random() * (t - e + 1) + e);
	};
})), ce = /* @__PURE__ */ e(((e, t) => {
	var n = T(), r = se(), i = c(), a = E(), o = b(), s = V();
	t.exports = new i({
		initialize: function(e) {
			this.parent = e, this.animationManager = e.scene.sys.anims, this.animationManager.on(o.REMOVE_ANIMATION, this.globalRemove, this), this.textureManager = this.animationManager.textureManager, this.anims = null, this.isPlaying = !1, this.hasStarted = !1, this.currentAnim = null, this.currentFrame = null, this.nextAnim = null, this.nextAnimsQueue = [], this.timeScale = 1, this.frameRate = 0, this.duration = 0, this.msPerFrame = 0, this.skipMissedFrames = !0, this.randomFrame = !1, this.delay = 0, this.repeat = 0, this.repeatDelay = 0, this.yoyo = !1, this.showBeforeDelay = !1, this.showOnStart = !1, this.hideOnComplete = !1, this.forward = !0, this.inReverse = !1, this.accumulator = 0, this.nextTick = 0, this.delayCounter = 0, this.repeatCounter = 0, this.pendingRepeat = !1, this._paused = !1, this._wasPlaying = !1, this._pendingStop = 0, this._pendingStopValue;
		},
		chain: function(e) {
			var t = this.parent;
			if (e === void 0) return this.nextAnimsQueue.length = 0, this.nextAnim = null, t;
			Array.isArray(e) || (e = [e]);
			for (var n = 0; n < e.length; n++) {
				var r = e[n];
				this.nextAnim ? this.nextAnimsQueue.push(r) : this.nextAnim = r;
			}
			return this.parent;
		},
		getName: function() {
			return this.currentAnim ? this.currentAnim.key : "";
		},
		getFrameName: function() {
			return this.currentFrame ? this.currentFrame.textureFrame : "";
		},
		load: function(e) {
			this.isPlaying && this.stop();
			var t = this.animationManager, n = typeof e == "string" ? e : s(e, "key", null), i = this.exists(n) ? this.get(n) : t.get(n);
			if (!i) console.warn("Missing animation: " + n);
			else {
				this.currentAnim = i;
				var a = i.getTotalFrames(), o = s(e, "frameRate", i.frameRate), c = s(e, "duration", i.duration);
				i.calculateDuration(this, a, c, o), this.delay = s(e, "delay", i.delay), this.repeat = s(e, "repeat", i.repeat), this.repeatDelay = s(e, "repeatDelay", i.repeatDelay), this.yoyo = s(e, "yoyo", i.yoyo), this.showBeforeDelay = s(e, "showBeforeDelay", i.showBeforeDelay), this.showOnStart = s(e, "showOnStart", i.showOnStart), this.hideOnComplete = s(e, "hideOnComplete", i.hideOnComplete), this.skipMissedFrames = s(e, "skipMissedFrames", i.skipMissedFrames), this.randomFrame = s(e, "randomFrame", i.randomFrame), this.timeScale = s(e, "timeScale", this.timeScale);
				var l = s(e, "startFrame", 0);
				l > a && (l = 0), this.randomFrame && (l = r(0, a - 1));
				var u = i.frames[l];
				l === 0 && !this.forward && (u = i.getLastFrame()), this.currentFrame = u;
			}
			return this.parent;
		},
		pause: function(e) {
			return this._paused || (this._paused = !0, this._wasPlaying = this.isPlaying, this.isPlaying = !1), e !== void 0 && this.setCurrentFrame(e), this.parent;
		},
		resume: function(e) {
			return this._paused && (this._paused = !1, this.isPlaying = this._wasPlaying), e !== void 0 && this.setCurrentFrame(e), this.parent;
		},
		playAfterDelay: function(e, t) {
			if (!this.isPlaying) this.delayCounter = t, this.play(e, !0);
			else {
				var n = this.nextAnim, r = this.nextAnimsQueue;
				n && r.unshift(n), this.nextAnim = e, this._pendingStop = 1, this._pendingStopValue = t;
			}
			return this.parent;
		},
		playAfterRepeat: function(e, t) {
			if (t === void 0 && (t = 1), !this.isPlaying) this.play(e);
			else {
				var n = this.nextAnim, r = this.nextAnimsQueue;
				n && r.unshift(n), this.repeatCounter !== -1 && t > this.repeatCounter && (t = this.repeatCounter), this.nextAnim = e, this._pendingStop = 2, this._pendingStopValue = t;
			}
			return this.parent;
		},
		play: function(e, t) {
			t === void 0 && (t = !1);
			var n = this.currentAnim, r = this.parent, i = typeof e == "string" ? e : e.key;
			if (t && this.isPlaying && n.key === i) return r;
			if (n && this.isPlaying) {
				var a = this.animationManager.getMix(n.key, e);
				if (a > 0) return this.playAfterDelay(e, a);
			}
			return this.forward = !0, this.inReverse = !1, this._paused = !1, this._wasPlaying = !0, this.startAnimation(e);
		},
		playReverse: function(e, t) {
			t === void 0 && (t = !1);
			var n = typeof e == "string" ? e : e.key;
			return t && this.isPlaying && this.currentAnim.key === n ? this.parent : (this.forward = !1, this.inReverse = !0, this._paused = !1, this._wasPlaying = !0, this.startAnimation(e));
		},
		startAnimation: function(e) {
			this.load(e);
			var t = this.currentAnim, n = this.parent;
			return t && (this.repeatCounter = this.repeat === -1 ? Number.MAX_VALUE : this.repeat, t.getFirstTick(this), this.isPlaying = !0, this.pendingRepeat = !1, this.hasStarted = !1, this._pendingStop = 0, this._pendingStopValue = 0, this._paused = !1, this.delayCounter += this.delay, this.delayCounter === 0 ? this.handleStart() : this.showBeforeDelay && this.setCurrentFrame(this.currentFrame)), n;
		},
		handleStart: function() {
			this.showOnStart && this.parent.setVisible(!0), this.setCurrentFrame(this.currentFrame), this.hasStarted = !0, this.emitEvents(o.ANIMATION_START);
		},
		handleRepeat: function() {
			this.pendingRepeat = !1, this.emitEvents(o.ANIMATION_REPEAT);
		},
		handleStop: function() {
			this._pendingStop = 0, this.isPlaying = !1, this.emitEvents(o.ANIMATION_STOP);
		},
		handleComplete: function() {
			this._pendingStop = 0, this.isPlaying = !1, this.hideOnComplete && this.parent.setVisible(!1), this.emitEvents(o.ANIMATION_COMPLETE, o.ANIMATION_COMPLETE_KEY);
		},
		emitEvents: function(e, t) {
			var n = this.currentAnim;
			if (n) {
				var r = this.currentFrame, i = this.parent, a = r.textureFrame;
				i.emit(e, n, r, i, a), t && i.emit(t + n.key, n, r, i, a);
			}
		},
		reverse: function() {
			return this.isPlaying && (this.inReverse = !this.inReverse, this.forward = !this.forward), this.parent;
		},
		getProgress: function() {
			var e = this.currentFrame;
			if (!e) return 0;
			var t = e.progress;
			return this.inReverse && (t *= -1), t;
		},
		setProgress: function(e) {
			return this.forward || (e = 1 - e), this.setCurrentFrame(this.currentAnim.getFrameByProgress(e)), this.parent;
		},
		setRepeat: function(e) {
			return this.repeatCounter = e === -1 ? Number.MAX_VALUE : e, this.parent;
		},
		globalRemove: function(e, t) {
			t === void 0 && (t = this.currentAnim), this.isPlaying && t.key === this.currentAnim.key && (this.stop(), this.setCurrentFrame(this.currentAnim.frames[0]));
		},
		restart: function(e, t) {
			e === void 0 && (e = !1), t === void 0 && (t = !1);
			var n = this.currentAnim, r = this.parent;
			return n ? (t && (this.repeatCounter = this.repeat === -1 ? Number.MAX_VALUE : this.repeat), n.getFirstTick(this), this.emitEvents(o.ANIMATION_RESTART), this.isPlaying = !0, this.pendingRepeat = !1, this.hasStarted = !e, this._pendingStop = 0, this._pendingStopValue = 0, this._paused = !1, this.setCurrentFrame(n.frames[0]), this.parent) : r;
		},
		complete: function() {
			if (this._pendingStop = 0, this.isPlaying = !1, this.currentAnim && this.handleComplete(), this.nextAnim) {
				var e = this.nextAnim;
				this.nextAnim = this.nextAnimsQueue.length > 0 ? this.nextAnimsQueue.shift() : null, this.play(e);
			}
			return this.parent;
		},
		stop: function() {
			if (this._pendingStop = 0, this.isPlaying = !1, this.delayCounter = 0, this.currentAnim && this.handleStop(), this.nextAnim) {
				var e = this.nextAnim;
				this.nextAnim = this.nextAnimsQueue.shift(), this.play(e);
			}
			return this.parent;
		},
		stopAfterDelay: function(e) {
			return this._pendingStop = 1, this._pendingStopValue = e, this.parent;
		},
		stopAfterRepeat: function(e) {
			return e === void 0 && (e = 1), this.repeatCounter !== -1 && e > this.repeatCounter && (e = this.repeatCounter), this._pendingStop = 2, this._pendingStopValue = e, this.parent;
		},
		stopOnFrame: function(e) {
			return this._pendingStop = 3, this._pendingStopValue = e, this.parent;
		},
		getTotalFrames: function() {
			return this.currentAnim ? this.currentAnim.getTotalFrames() : 0;
		},
		update: function(e, t) {
			var n = this.currentAnim;
			if (this.isPlaying && n && !n.paused) {
				if (this.accumulator += t * this.timeScale * this.animationManager.globalTimeScale, this._pendingStop === 1 && (this._pendingStopValue -= t, this._pendingStopValue <= 0)) return this.stop();
				if (!this.hasStarted) this.accumulator >= this.delayCounter && (this.accumulator -= this.delayCounter, this.handleStart());
				else if (this.accumulator >= this.nextTick && (this.forward ? n.nextFrame(this) : n.previousFrame(this), this.isPlaying && this._pendingStop === 0 && this.skipMissedFrames && this.accumulator > this.nextTick)) {
					var r = 0;
					do
						this.forward ? n.nextFrame(this) : n.previousFrame(this), r++;
					while (this.isPlaying && this.accumulator > this.nextTick && r < 60);
				}
			}
		},
		setCurrentFrame: function(e) {
			var t = this.parent;
			return this.currentFrame = e, t.texture = e.frame.texture, t.frame = e.frame, t.isCropped && t.frame.updateCropUVs(t._crop, t.flipX, t.flipY), e.setAlpha && (t.alpha = e.alpha), t.setSizeToFrame(), t._originComponent && (e.frame.customPivot ? t.setOrigin(e.frame.pivotX, e.frame.pivotY) : t.updateDisplayOrigin()), this.isPlaying && this.hasStarted && (this.emitEvents(o.ANIMATION_UPDATE), this._pendingStop === 3 && this._pendingStopValue === e && this.stop()), t;
		},
		nextFrame: function() {
			return this.currentAnim && this.currentAnim.nextFrame(this), this.parent;
		},
		previousFrame: function() {
			return this.currentAnim && this.currentAnim.previousFrame(this), this.parent;
		},
		get: function(e) {
			return this.anims ? this.anims.get(e) : null;
		},
		exists: function(e) {
			return this.anims ? this.anims.has(e) : !1;
		},
		create: function(e) {
			var t = e.key, r = !1;
			return t && (r = this.get(t), r ? console.warn("Animation key already exists: " + t) : (r = new n(this, t, e), this.anims ||= new a(), this.anims.set(t, r))), r;
		},
		createFromAseprite: function(e, t) {
			return this.animationManager.createFromAseprite(e, t, this.parent);
		},
		generateFrameNames: function(e, t) {
			return this.animationManager.generateFrameNames(e, t);
		},
		generateFrameNumbers: function(e, t) {
			return this.animationManager.generateFrameNumbers(e, t);
		},
		remove: function(e) {
			var t = this.get(e);
			return t && (this.currentAnim === t && this.stop(), this.anims.delete(e)), t;
		},
		destroy: function() {
			this.animationManager.off(o.REMOVE_ANIMATION, this.globalRemove, this), this.anims && this.anims.clear(), this.animationManager = null, this.parent = null, this.nextAnim = null, this.nextAnimsQueue.length = 0, this.currentAnim = null, this.currentFrame = null;
		},
		isPaused: { get: function() {
			return this._paused;
		} }
	});
})), le = /* @__PURE__ */ e(((e, t) => {
	t.exports = {
		Animation: T(),
		AnimationFrame: S(),
		AnimationManager: oe(),
		AnimationState: ce(),
		Events: b()
	};
})), ue = /* @__PURE__ */ e(((e, t) => {
	t.exports = "add";
})), de = /* @__PURE__ */ e(((e, t) => {
	t.exports = "remove";
})), fe = /* @__PURE__ */ e(((e, t) => {
	t.exports = {
		ADD: ue(),
		REMOVE: de()
	};
})), pe = /* @__PURE__ */ e(((e, t) => {
	var n = c(), r = E(), i = D(), a = fe();
	t.exports = new n({
		initialize: function() {
			this.entries = new r(), this.events = new i();
		},
		add: function(e, t) {
			return this.entries.set(e, t), this.events.emit(a.ADD, this, e, t), this;
		},
		has: function(e) {
			return this.entries.has(e);
		},
		exists: function(e) {
			return this.entries.has(e);
		},
		get: function(e) {
			return this.entries.get(e);
		},
		remove: function(e) {
			var t = this.get(e);
			return t && (this.entries.delete(e), this.events.emit(a.REMOVE, this, e, t.data)), this;
		},
		getKeys: function() {
			return this.entries.keys();
		},
		destroy: function() {
			this.entries.clear(), this.events.removeAllListeners(), this.entries = null, this.events = null;
		}
	});
})), me = /* @__PURE__ */ e(((e, t) => {
	var n = pe(), r = c(), i = B();
	t.exports = new r({
		initialize: function(e) {
			this.game = e, this.binary = new n(), this.bitmapFont = new n(), this.json = new n(), this.physics = new n(), this.shader = new n(), this.audio = new n(), this.video = new n(), this.text = new n(), this.html = new n(), this.obj = new n(), this.tilemap = new n(), this.xml = new n(), this.custom = {}, this.game.events.once(i.DESTROY, this.destroy, this);
		},
		addCustom: function(e) {
			return this.custom.hasOwnProperty(e) || (this.custom[e] = new n()), this.custom[e];
		},
		destroy: function() {
			for (var e = [
				"binary",
				"bitmapFont",
				"json",
				"physics",
				"shader",
				"audio",
				"video",
				"text",
				"html",
				"obj",
				"tilemap",
				"xml"
			], t = 0; t < e.length; t++) this[e[t]].destroy(), this[e[t]] = null;
			for (var n in this.custom) this.custom[n].destroy();
			this.custom = null, this.game = null;
		}
	});
})), he = /* @__PURE__ */ e(((e, t) => {
	t.exports = {
		BaseCache: pe(),
		CacheManager: me(),
		Events: fe()
	};
})), ge = /* @__PURE__ */ e(((e, t) => {
	var n = s(), r = 2;
	t.exports = {
		_alpha: 1,
		_alphaTL: 1,
		_alphaTR: 1,
		_alphaBL: 1,
		_alphaBR: 1,
		clearAlpha: function() {
			return this.setAlpha(1);
		},
		setAlpha: function(e, t, r, i) {
			return e === void 0 && (e = 1), t === void 0 ? this.alpha = e : (this._alphaTL = n(e, 0, 1), this._alphaTR = n(t, 0, 1), this._alphaBL = n(r, 0, 1), this._alphaBR = n(i, 0, 1)), this;
		},
		alpha: {
			get: function() {
				return this._alpha;
			},
			set: function(e) {
				var t = n(e, 0, 1);
				this._alpha = t, this._alphaTL = t, this._alphaTR = t, this._alphaBL = t, this._alphaBR = t, t === 0 ? this.renderFlags &= ~r : this.renderFlags |= r;
			}
		},
		alphaTopLeft: {
			get: function() {
				return this._alphaTL;
			},
			set: function(e) {
				var t = n(e, 0, 1);
				this._alphaTL = t, t !== 0 && (this.renderFlags |= r);
			}
		},
		alphaTopRight: {
			get: function() {
				return this._alphaTR;
			},
			set: function(e) {
				var t = n(e, 0, 1);
				this._alphaTR = t, t !== 0 && (this.renderFlags |= r);
			}
		},
		alphaBottomLeft: {
			get: function() {
				return this._alphaBL;
			},
			set: function(e) {
				var t = n(e, 0, 1);
				this._alphaBL = t, t !== 0 && (this.renderFlags |= r);
			}
		},
		alphaBottomRight: {
			get: function() {
				return this._alphaBR;
			},
			set: function(e) {
				var t = n(e, 0, 1);
				this._alphaBR = t, t !== 0 && (this.renderFlags |= r);
			}
		}
	};
})), _e = /* @__PURE__ */ e(((e, t) => {
	var n = s(), r = 2;
	t.exports = {
		_alpha: 1,
		clearAlpha: function() {
			return this.setAlpha(1);
		},
		setAlpha: function(e) {
			return e === void 0 && (e = 1), this.alpha = e, this;
		},
		alpha: {
			get: function() {
				return this._alpha;
			},
			set: function(e) {
				var t = n(e, 0, 1);
				this._alpha = t, t === 0 ? this.renderFlags &= ~r : this.renderFlags |= r;
			}
		}
	};
})), ve = /* @__PURE__ */ e(((e, t) => {
	var r = n();
	t.exports = {
		_blendMode: r.NORMAL,
		blendMode: {
			get: function() {
				return this._blendMode;
			},
			set: function(e) {
				typeof e == "string" && (e = r[e]), e |= 0, e >= -1 && (this._blendMode = e);
			}
		},
		setBlendMode: function(e) {
			return this.blendMode = e, this;
		}
	};
})), ye = /* @__PURE__ */ e(((e, t) => {
	t.exports = {
		width: 0,
		height: 0,
		displayWidth: {
			get: function() {
				return this.scaleX * this.width;
			},
			set: function(e) {
				this.scaleX = e / this.width;
			}
		},
		displayHeight: {
			get: function() {
				return this.scaleY * this.height;
			},
			set: function(e) {
				this.scaleY = e / this.height;
			}
		},
		setSize: function(e, t) {
			return this.width = e, this.height = t, this;
		},
		setDisplaySize: function(e, t) {
			return this.displayWidth = e, this.displayHeight = t, this;
		}
	};
})), be = /* @__PURE__ */ e(((e, t) => {
	t.exports = {
		texture: null,
		frame: null,
		isCropped: !1,
		setCrop: function(e, t, n, r) {
			if (e === void 0) this.isCropped = !1;
			else if (this.frame) {
				if (typeof e == "number") this.frame.setCropUVs(this._crop, e, t, n, r, this.flipX, this.flipY);
				else {
					var i = e;
					this.frame.setCropUVs(this._crop, i.x, i.y, i.width, i.height, this.flipX, this.flipY);
				}
				this.isCropped = !0;
			}
			return this;
		},
		resetCropObject: function() {
			return {
				u0: 0,
				v0: 0,
				u1: 0,
				v1: 0,
				width: 0,
				height: 0,
				x: 0,
				y: 0,
				flipX: !1,
				flipY: !1,
				cx: 0,
				cy: 0,
				cw: 0,
				ch: 0
			};
		}
	};
})), xe = /* @__PURE__ */ e(((e, t) => {
	t.exports = function(e) {
		if (!Array.isArray(e) || !Array.isArray(e[0])) return !1;
		for (var t = e[0].length, n = 1; n < e.length; n++) if (e[n].length !== t) return !1;
		return !0;
	};
})), Se = /* @__PURE__ */ e(((e, t) => {
	var n = ae(), r = xe();
	t.exports = function(e) {
		var t = "";
		if (!r(e)) return t;
		for (var i = 0; i < e.length; i++) {
			for (var a = 0; a < e[i].length; a++) {
				var o = e[i][a].toString();
				t += o === "undefined" ? "?" : n(o, 2), a < e[i].length - 1 && (t += " |");
			}
			if (i < e.length - 1) {
				t += "\n";
				for (var s = 0; s < e[i].length; s++) t += "---", s < e[i].length - 1 && (t += "+");
				t += "\n";
			}
		}
		return t;
	};
})), Ce = /* @__PURE__ */ e(((e, t) => {
	t.exports = function(e) {
		return e.reverse();
	};
})), we = /* @__PURE__ */ e(((e, t) => {
	t.exports = function(e) {
		for (var t = 0; t < e.length; t++) e[t].reverse();
		return e;
	};
})), Te = /* @__PURE__ */ e(((e, t) => {
	t.exports = function(e) {
		for (var t = e.length, n = e[0].length, r = Array(n), i = 0; i < n; i++) {
			r[i] = Array(t);
			for (var a = t - 1; a > -1; a--) r[i][a] = e[a][i];
		}
		return r;
	};
})), Ee = /* @__PURE__ */ e(((e, t) => {
	var n = xe(), r = Te();
	t.exports = function(e, t) {
		if (t === void 0 && (t = 90), !n(e)) return null;
		if (typeof t != "string" && (t = (t % 360 + 360) % 360), t === 90 || t === -270 || t === "rotateLeft") e = r(e), e.reverse();
		else if (t === -90 || t === 270 || t === "rotateRight") e.reverse(), e = r(e);
		else if (Math.abs(t) === 180 || t === "rotate180") {
			for (var i = 0; i < e.length; i++) e[i].reverse();
			e.reverse();
		}
		return e;
	};
})), De = /* @__PURE__ */ e(((e, t) => {
	var n = Ee();
	t.exports = function(e) {
		return n(e, 180);
	};
})), Oe = /* @__PURE__ */ e(((e, t) => {
	var n = Ee();
	t.exports = function(e, t) {
		t === void 0 && (t = 1);
		for (var r = 0; r < t; r++) e = n(e, 90);
		return e;
	};
})), ke = /* @__PURE__ */ e(((e, t) => {
	var n = Ee();
	t.exports = function(e, t) {
		t === void 0 && (t = 1);
		for (var r = 0; r < t; r++) e = n(e, -90);
		return e;
	};
})), Ae = /* @__PURE__ */ e(((e, t) => {
	t.exports = function(e, t) {
		t === void 0 && (t = 1);
		for (var n = null, r = 0; r < t; r++) n = e.shift(), e.push(n);
		return n;
	};
})), je = /* @__PURE__ */ e(((e, t) => {
	t.exports = function(e, t) {
		t === void 0 && (t = 1);
		for (var n = null, r = 0; r < t; r++) n = e.pop(), e.unshift(n);
		return n;
	};
})), Me = /* @__PURE__ */ e(((e, t) => {
	var n = Ae(), r = je();
	t.exports = function(e, t, i) {
		if (t === void 0 && (t = 0), i === void 0 && (i = 0), i !== 0 && (i < 0 ? n(e, Math.abs(i)) : r(e, i)), t !== 0) for (var a = 0; a < e.length; a++) {
			var o = e[a];
			t < 0 ? n(o, Math.abs(t)) : r(o, t);
		}
		return e;
	};
})), Ne = /* @__PURE__ */ e(((e, t) => {
	t.exports = {
		CheckMatrix: xe(),
		MatrixToString: Se(),
		ReverseColumns: Ce(),
		ReverseRows: we(),
		Rotate180: De(),
		RotateLeft: Oe(),
		RotateMatrix: Ee(),
		RotateRight: ke(),
		Translate: Me(),
		TransposeMatrix: Te()
	};
})), Pe = /* @__PURE__ */ e(((e, t) => {
	t.exports = function(e, t, n, r, i) {
		if (i === void 0 && (i = e), n > 0) {
			var a = n - e.length;
			if (a <= 0) return null;
		}
		if (!Array.isArray(t)) return e.indexOf(t) === -1 ? (e.push(t), r && r.call(i, t), t) : null;
		for (var o = t.length - 1; o >= 0;) e.indexOf(t[o]) !== -1 && t.splice(o, 1), o--;
		if (o = t.length, o === 0) return null;
		n > 0 && o > a && (t.splice(a), o = a);
		for (var s = 0; s < o; s++) {
			var c = t[s];
			e.push(c), r && r.call(i, c);
		}
		return t;
	};
})), Fe = /* @__PURE__ */ e(((e, t) => {
	t.exports = function(e, t, n, r, i, a) {
		if (n === void 0 && (n = 0), a === void 0 && (a = e), r > 0) {
			var o = r - e.length;
			if (o <= 0) return null;
		}
		if (!Array.isArray(t)) return e.indexOf(t) === -1 ? (e.splice(n, 0, t), i && i.call(a, t), t) : null;
		for (var s = t.length - 1; s >= 0;) e.indexOf(t[s]) !== -1 && t.pop(), s--;
		if (s = t.length, s === 0) return null;
		r > 0 && s > o && (t.splice(o), s = o);
		for (var c = s - 1; c >= 0; c--) {
			var l = t[c];
			e.splice(n, 0, l), i && i.call(a, l);
		}
		return t;
	};
})), Ie = /* @__PURE__ */ e(((e, t) => {
	t.exports = function(e, t) {
		var n = e.indexOf(t);
		return n !== -1 && n < e.length && (e.splice(n, 1), e.push(t)), t;
	};
})), Le = /* @__PURE__ */ e(((e, t) => {
	t.exports = function(e, t, n, r) {
		var i = e.length;
		if (t < 0 || t >= i || t >= n || n > i) {
			if (r) throw Error("Range Error: Values outside acceptable range");
			return !1;
		}
		return !0;
	};
})), Re = /* @__PURE__ */ e(((e, t) => {
	var n = Le();
	t.exports = function(e, t, r, i, a) {
		i === void 0 && (i = 0), a === void 0 && (a = e.length);
		var o = 0;
		if (n(e, i, a)) for (var s = i; s < a; s++) e[s][t] === r && o++;
		return o;
	};
})), ze = /* @__PURE__ */ e(((e, t) => {
	t.exports = function(e, t, n) {
		var r, i = [null];
		for (r = 3; r < arguments.length; r++) i.push(arguments[r]);
		for (r = 0; r < e.length; r++) i[0] = e[r], t.apply(n, i);
		return e;
	};
})), Be = /* @__PURE__ */ e(((e, t) => {
	var n = Le();
	t.exports = function(e, t, r, i, a) {
		if (i === void 0 && (i = 0), a === void 0 && (a = e.length), n(e, i, a)) {
			var o, s = [null];
			for (o = 5; o < arguments.length; o++) s.push(arguments[o]);
			for (o = i; o < a; o++) s[0] = e[o], t.apply(r, s);
		}
		return e;
	};
})), Ve = /* @__PURE__ */ e(((e, t) => {
	var n = function(e, t) {
		t === void 0 && (t = []);
		for (var r = 0; r < e.length; r++) Array.isArray(e[r]) ? n(e[r], t) : t.push(e[r]);
		return t;
	};
	t.exports = n;
})), He = /* @__PURE__ */ e(((e, t) => {
	var n = Le();
	t.exports = function(e, t, r, i, a) {
		i === void 0 && (i = 0), a === void 0 && (a = e.length);
		var o = [];
		if (n(e, i, a)) for (var s = i; s < a; s++) {
			var c = e[s];
			(!t || t && r === void 0 && c.hasOwnProperty(t) || t && r !== void 0 && c[t] === r) && o.push(c);
		}
		return o;
	};
})), Ue = /* @__PURE__ */ e(((e, t) => {
	var n = Le();
	t.exports = function(e, t, r, i, a) {
		if (i === void 0 && (i = 0), a === void 0 && (a = e.length), i !== -1) {
			if (n(e, i, a)) for (var o = i; o < a; o++) {
				var s = e[o];
				if (!t || t && r === void 0 && s.hasOwnProperty(t) || t && r !== void 0 && s[t] === r) return s;
			}
		} else if (n(e, 0, a)) for (var o = a; o >= 0; o--) {
			var s = e[o];
			if (!t || t && r === void 0 && s.hasOwnProperty(t) || t && r !== void 0 && s[t] === r) return s;
		}
		return null;
	};
})), We = /* @__PURE__ */ e(((e, t) => {
	t.exports = function(e, t, n) {
		t === void 0 && (t = 0), n === void 0 && (n = e.length);
		var r = t + Math.floor(Math.random() * n);
		return e[r] === void 0 ? null : e[r];
	};
})), Ge = /* @__PURE__ */ e(((e, t) => {
	t.exports = function(e, t) {
		var n = e.indexOf(t);
		if (n > 0) {
			var r = e[n - 1], i = e.indexOf(r);
			e[n] = r, e[i] = t;
		}
		return e;
	};
})), Ke = /* @__PURE__ */ e(((e, t) => {
	t.exports = function(e, t, n) {
		var r = e.indexOf(t);
		if (r === -1 || n < 0 || n >= e.length) throw Error("Supplied index out of bounds");
		return r !== n && (e.splice(r, 1), e.splice(n, 0, t)), t;
	};
})), qe = /* @__PURE__ */ e(((e, t) => {
	t.exports = function(e, t) {
		var n = e.indexOf(t);
		if (n !== -1 && n < e.length - 1) {
			var r = e[n + 1], i = e.indexOf(r);
			e[n] = r, e[i] = t;
		}
		return e;
	};
})), Je = /* @__PURE__ */ e(((e, t) => {
	t.exports = function(e, t, n) {
		if (t === n) return e;
		var r = e.indexOf(t), i = e.indexOf(n);
		if (r < 0 || i < 0) throw Error("Supplied items must be elements of the same array");
		return r > i || (e.splice(r, 1), i = e.indexOf(n), e.splice(i + 1, 0, t)), e;
	};
})), Ye = /* @__PURE__ */ e(((e, t) => {
	t.exports = function(e, t, n) {
		if (t === n) return e;
		var r = e.indexOf(t), i = e.indexOf(n);
		if (r < 0 || i < 0) throw Error("Supplied items must be elements of the same array");
		return r < i || (e.splice(r, 1), i === 0 ? e.unshift(t) : e.splice(i, 0, t)), e;
	};
})), Xe = /* @__PURE__ */ e(((e, t) => {
	t.exports = function(e) {
		return e > 0 ? Math.ceil(e) : Math.floor(e);
	};
})), Ze = /* @__PURE__ */ e(((e, t) => {
	var n = Xe();
	t.exports = function(e, t, r) {
		e === void 0 && (e = 0), t === void 0 && (t = null), r === void 0 && (r = 1), t === null && (t = e, e = 0);
		for (var i = [], a = Math.max(n((t - e) / (r || 1)), 0), o = 0; o < a; o++) i.push(e), e += r;
		return i;
	};
})), Qe = /* @__PURE__ */ e(((e, t) => {
	function n(e, t, n) {
		var r = e[t];
		e[t] = e[n], e[n] = r;
	}
	function r(e, t) {
		return e < t ? -1 : +(e > t);
	}
	var i = function(e, t, a, o, s) {
		for (a === void 0 && (a = 0), o === void 0 && (o = e.length - 1), s === void 0 && (s = r); o > a;) {
			if (o - a > 600) {
				var c = o - a + 1, l = t - a + 1, u = Math.log(c), d = .5 * Math.exp(2 * u / 3), f = .5 * Math.sqrt(u * d * (c - d) / c) * (l - c / 2 < 0 ? -1 : 1);
				i(e, t, Math.max(a, Math.floor(t - l * d / c + f)), Math.min(o, Math.floor(t + (c - l) * d / c + f)), s);
			}
			var p = e[t], m = a, h = o;
			for (n(e, a, t), s(e[o], p) > 0 && n(e, a, o); m < h;) {
				for (n(e, m, h), m++, h--; s(e[m], p) < 0;) m++;
				for (; s(e[h], p) > 0;) h--;
			}
			s(e[a], p) === 0 ? n(e, a, h) : (h++, n(e, h, o)), h <= t && (a = h + 1), t <= h && (o = h - 1);
		}
	};
	t.exports = i;
})), $e = /* @__PURE__ */ e(((e, t) => {
	t.exports = function(e) {
		for (var t = e.length - 1; t > 0; t--) {
			var n = Math.floor(Math.random() * (t + 1)), r = e[t];
			e[t] = e[n], e[n] = r;
		}
		return e;
	};
})), et = /* @__PURE__ */ e(((e, t) => {
	var n = C(), r = $e(), i = function(e, t, n) {
		for (var r = [], i = 0; i < e.length; i++) for (var a = 0; a < t.length; a++) for (var o = 0; o < n; o++) r.push({
			a: e[i],
			b: t[a]
		});
		return r;
	};
	t.exports = function(e, t, a) {
		var o = n(a, "max", 0), s = n(a, "qty", 1), c = n(a, "random", !1), l = n(a, "randomB", !1), u = n(a, "repeat", 0), d = n(a, "yoyo", !1), f = [];
		if (l && r(t), u === -1) {
			if (o === 0) u = 0;
			else {
				var p = e.length * t.length * s;
				d && (p *= 2), u = Math.ceil(o / p);
			}
		}
		for (var m = 0; m <= u; m++) {
			var h = i(e, t, s);
			c && r(h), f = f.concat(h), d && (h.reverse(), f = f.concat(h));
		}
		return o && f.splice(o), f;
	};
})), tt = /* @__PURE__ */ e(((e, t) => {
	t.exports = function(e, t) {
		if (!(t >= e.length)) {
			for (var n = e.length - 1, r = e[t], i = t; i < n; i++) e[i] = e[i + 1];
			return e.length = n, r;
		}
	};
})), nt = /* @__PURE__ */ e(((e, t) => {
	var n = tt();
	t.exports = function(e, t, r, i) {
		i === void 0 && (i = e);
		var a;
		if (!Array.isArray(t)) return a = e.indexOf(t), a === -1 ? null : (n(e, a), r && r.call(i, t), t);
		for (var o = t.length - 1, s = []; o >= 0;) {
			var c = t[o];
			a = e.indexOf(c), a !== -1 && (n(e, a), s.push(c), r && r.call(i, c)), o--;
		}
		return s;
	};
})), rt = /* @__PURE__ */ e(((e, t) => {
	var n = tt();
	t.exports = function(e, t, r, i) {
		if (i === void 0 && (i = e), t < 0 || t > e.length - 1) throw Error("Index out of bounds");
		var a = n(e, t);
		return r && r.call(i, a), a;
	};
})), it = /* @__PURE__ */ e(((e, t) => {
	var n = Le();
	t.exports = function(e, t, r, i, a) {
		if (t === void 0 && (t = 0), r === void 0 && (r = e.length), a === void 0 && (a = e), n(e, t, r)) {
			var o = r - t, s = e.splice(t, o);
			if (i) for (var c = 0; c < s.length; c++) {
				var l = s[c];
				i.call(a, l);
			}
			return s;
		}
		return [];
	};
})), at = /* @__PURE__ */ e(((e, t) => {
	var n = tt();
	t.exports = function(e, t, r) {
		return t === void 0 && (t = 0), r === void 0 && (r = e.length), n(e, t + Math.floor(Math.random() * r));
	};
})), ot = /* @__PURE__ */ e(((e, t) => {
	t.exports = function(e, t, n) {
		var r = e.indexOf(t), i = e.indexOf(n);
		return r !== -1 && i === -1 && (e[r] = n, !0);
	};
})), st = /* @__PURE__ */ e(((e, t) => {
	t.exports = function(e, t) {
		var n = e.indexOf(t);
		return n !== -1 && n > 0 && (e.splice(n, 1), e.unshift(t)), t;
	};
})), ct = /* @__PURE__ */ e(((e, t) => {
	var n = Le();
	t.exports = function(e, t, r, i, a) {
		if (i === void 0 && (i = 0), a === void 0 && (a = e.length), n(e, i, a)) for (var o = i; o < a; o++) {
			var s = e[o];
			s.hasOwnProperty(t) && (s[t] = r);
		}
		return e;
	};
})), lt = /* @__PURE__ */ e(((e, t) => {
	var n = {
		android: !1,
		chromeOS: !1,
		cordova: !1,
		crosswalk: !1,
		desktop: !1,
		ejecta: !1,
		electron: !1,
		iOS: !1,
		iOSVersion: 0,
		iPad: !1,
		iPhone: !1,
		kindle: !1,
		linux: !1,
		macOS: !1,
		node: !1,
		nodeWebkit: !1,
		pixelRatio: 1,
		webApp: !1,
		windows: !1,
		windowsPhone: !1
	};
	function r() {
		if (typeof importScripts == "function") return n;
		var e = navigator.userAgent;
		/Windows/.test(e) ? n.windows = !0 : /Mac OS/.test(e) && !/like Mac OS/.test(e) ? navigator.maxTouchPoints && navigator.maxTouchPoints > 2 ? (n.iOS = !0, n.iPad = !0, navigator.appVersion.match(/Version\/(\d+)/), n.iOSVersion = parseInt(RegExp.$1, 10)) : n.macOS = !0 : /Android/.test(e) ? n.android = !0 : /Linux/.test(e) ? n.linux = !0 : /iP[ao]d|iPhone/i.test(e) ? (n.iOS = !0, navigator.appVersion.match(/OS (\d+)/), n.iOSVersion = parseInt(RegExp.$1, 10), n.iPhone = e.toLowerCase().indexOf("iphone") !== -1, n.iPad = e.toLowerCase().indexOf("ipad") !== -1) : /Kindle/.test(e) || /\bKF[A-Z][A-Z]+/.test(e) || /Silk.*Mobile Safari/.test(e) ? n.kindle = !0 : /CrOS/.test(e) && (n.chromeOS = !0), (/Windows Phone/i.test(e) || /IEMobile/i.test(e)) && (n.android = !1, n.iOS = !1, n.macOS = !1, n.windows = !0, n.windowsPhone = !0);
		var t = /Silk/.test(e);
		return (n.windows || n.macOS || n.linux && !t || n.chromeOS) && (n.desktop = !0), (n.windowsPhone || /Windows NT/i.test(e) && /Touch/i.test(e)) && (n.desktop = !1), navigator.standalone && (n.webApp = !0), typeof importScripts != "function" && (window.cordova !== void 0 && (n.cordova = !0), window.ejecta !== void 0 && (n.ejecta = !0)), typeof process < "u" && process.versions && process.versions.node && (n.node = !0), n.node && typeof process.versions == "object" && (n.nodeWebkit = !!process.versions["node-webkit"], n.electron = !!process.versions.electron), /Crosswalk/.test(e) && (n.crosswalk = !0), n.pixelRatio = window.devicePixelRatio || 1, n;
	}
	t.exports = r();
})), ut = /* @__PURE__ */ e(((e, t) => {
	var n = lt(), r = {
		chrome: !1,
		chromeVersion: 0,
		edge: !1,
		firefox: !1,
		firefoxVersion: 0,
		ie: !1,
		ieVersion: 0,
		mobileSafari: !1,
		opera: !1,
		safari: !1,
		safariVersion: 0,
		silk: !1,
		trident: !1,
		tridentVersion: 0,
		es2019: !1
	};
	function i() {
		var e = navigator.userAgent;
		return /Edg\/\d+/.test(e) ? (r.edge = !0, r.es2019 = !0) : /OPR/.test(e) ? (r.opera = !0, r.es2019 = !0) : /Chrome\/(\d+)/.test(e) && !n.windowsPhone ? (r.chrome = !0, r.chromeVersion = parseInt(RegExp.$1, 10), r.es2019 = r.chromeVersion > 69) : /Firefox\D+(\d+)/.test(e) ? (r.firefox = !0, r.firefoxVersion = parseInt(RegExp.$1, 10), r.es2019 = r.firefoxVersion > 10) : /AppleWebKit\/(?!.*CriOS)/.test(e) && n.iOS ? (r.mobileSafari = !0, r.es2019 = !0) : /MSIE (\d+\.\d+);/.test(e) ? (r.ie = !0, r.ieVersion = parseInt(RegExp.$1, 10)) : /Version\/(\d+\.\d+(\.\d+)?) Safari/.test(e) && !n.windowsPhone ? (r.safari = !0, r.safariVersion = parseInt(RegExp.$1, 10), r.es2019 = r.safariVersion > 10) : /Trident\/(\d+\.\d+)(.*)rv:(\d+\.\d+)/.test(e) && (r.ie = !0, r.trident = !0, r.tridentVersion = parseInt(RegExp.$1, 10), r.ieVersion = parseInt(RegExp.$3, 10)), /Silk/.test(e) && (r.silk = !0), r;
	}
	t.exports = i();
})), dt = /* @__PURE__ */ e(((e, t) => {
	var n = "";
	t.exports = function() {
		var e = function(e) {
			for (var t = [
				"i",
				"webkitI",
				"msI",
				"mozI",
				"oI"
			], n = 0; n < t.length; n++) {
				var r = t[n] + "mageSmoothingEnabled";
				if (r in e) return r;
			}
			return null;
		};
		return {
			disable: function(t) {
				return n === "" && (n = e(t)), n && (t[n] = !1), t;
			},
			enable: function(t) {
				return n === "" && (n = e(t)), n && (t[n] = !0), t;
			},
			getPrefix: e,
			isEnabled: function(e) {
				return n === null ? null : e[n];
			}
		};
	}();
})), ft = /* @__PURE__ */ e(((e, t) => {
	var n = i(), r = dt(), a = [], o = !1;
	t.exports = function() {
		var e = function(e, t, i, c, l) {
			t === void 0 && (t = 1), i === void 0 && (i = 1), c === void 0 && (c = n.CANVAS), l === void 0 && (l = !1);
			var u, d = s(c);
			return d === null ? (d = {
				parent: e,
				canvas: document.createElement("canvas"),
				type: c
			}, c === n.CANVAS && a.push(d), u = d.canvas) : (d.parent = e, u = d.canvas), l && (d.parent = u), u.width = t, u.height = i, o && c === n.CANVAS && r.disable(u.getContext("2d", { willReadFrequently: !1 })), u;
		}, t = function(t, r, i) {
			return e(t, r, i, n.CANVAS);
		}, i = function(t, r, i) {
			return e(t, r, i, n.WEBGL);
		}, s = function(e) {
			if (e === void 0 && (e = n.CANVAS), e === n.WEBGL) return null;
			for (var t = 0; t < a.length; t++) {
				var r = a[t];
				if (!r.parent && r.type === e) return r;
			}
			return null;
		}, c = function(e) {
			var t = e instanceof HTMLCanvasElement;
			a.forEach(function(n) {
				(t && n.canvas === e || !t && n.parent === e) && (n.parent = null, n.canvas.width = 1, n.canvas.height = 1);
			});
		}, l = function() {
			var e = 0;
			return a.forEach(function(t) {
				t.parent && e++;
			}), e;
		};
		return {
			create2D: t,
			create: e,
			createWebGL: i,
			disableSmoothing: function() {
				o = !0;
			},
			enableSmoothing: function() {
				o = !1;
			},
			first: s,
			free: function() {
				return a.length - l();
			},
			pool: a,
			remove: c,
			total: l
		};
	}();
})), pt = /* @__PURE__ */ e(((e, t) => {
	var n = lt(), r = ut(), i = ft(), a = {
		canvas: !1,
		canvasBitBltShift: null,
		file: !1,
		fileSystem: !1,
		getUserMedia: !0,
		littleEndian: !1,
		localStorage: !1,
		pointerLock: !1,
		stableSort: !1,
		support32bit: !1,
		vibration: !1,
		webGL: !1,
		worker: !1
	};
	function o() {
		var e = /* @__PURE__ */ new ArrayBuffer(4), t = new Uint8Array(e), n = new Uint32Array(e);
		return t[0] = 161, t[1] = 178, t[2] = 195, t[3] = 212, n[0] === 3569595041 || n[0] !== 2712847316 && null;
	}
	function s() {
		if (typeof importScripts == "function") return a;
		a.canvas = !!window.CanvasRenderingContext2D;
		try {
			a.localStorage = !!localStorage.getItem;
		} catch {
			a.localStorage = !1;
		}
		a.file = !!window.File && !!window.FileReader && !!window.FileList && !!window.Blob, a.fileSystem = !!window.requestFileSystem;
		var e = !1;
		return a.webGL = function() {
			if (window.WebGLRenderingContext) try {
				var t = i.createWebGL(this), n = t.getContext("webgl") || t.getContext("experimental-webgl"), r = i.create2D(this);
				return e = r.getContext("2d", { willReadFrequently: !0 }).createImageData(1, 1).data instanceof Uint8ClampedArray, i.remove(t), i.remove(r), !!n;
			} catch {
				return !1;
			}
			return !1;
		}(), a.worker = !!window.Worker, a.pointerLock = "pointerLockElement" in document || "mozPointerLockElement" in document || "webkitPointerLockElement" in document, navigator.getUserMedia = navigator.getUserMedia || navigator.webkitGetUserMedia || navigator.mozGetUserMedia || navigator.msGetUserMedia || navigator.oGetUserMedia, window.URL = window.URL || window.webkitURL || window.mozURL || window.msURL, a.getUserMedia = a.getUserMedia && !!navigator.getUserMedia && !!window.URL, r.firefox && r.firefoxVersion < 21 && (a.getUserMedia = !1), !n.iOS && (r.ie || r.firefox || r.chrome) && (a.canvasBitBltShift = !0), (r.safari || r.mobileSafari) && (a.canvasBitBltShift = !1), navigator.vibrate = navigator.vibrate || navigator.webkitVibrate || navigator.mozVibrate || navigator.msVibrate, navigator.vibrate && (a.vibration = !0), typeof ArrayBuffer < "u" && typeof Uint8Array < "u" && typeof Uint32Array < "u" && (a.littleEndian = o()), a.support32bit = typeof ArrayBuffer < "u" && typeof Uint8ClampedArray < "u" && typeof Int32Array < "u" && a.littleEndian !== null && e, a;
	}
	t.exports = s();
})), mt = /* @__PURE__ */ e(((e, t) => {
	var n = ut(), r = {
		gamepads: !1,
		mspointer: !1,
		touch: !1,
		wheelEvent: null
	};
	function i() {
		return typeof importScripts == "function" || (("ontouchstart" in document.documentElement || navigator.maxTouchPoints && navigator.maxTouchPoints >= 1) && (r.touch = !0), (navigator.msPointerEnabled || navigator.pointerEnabled) && (r.mspointer = !0), navigator.getGamepads && (r.gamepads = !0), "onwheel" in window || n.ie && "WheelEvent" in window ? r.wheelEvent = "wheel" : "onmousewheel" in window ? r.wheelEvent = "mousewheel" : n.firefox && "MouseScrollEvent" in window && (r.wheelEvent = "DOMMouseScroll")), r;
	}
	t.exports = i();
})), ht = /* @__PURE__ */ e(((e, t) => {
	var n = ut(), r = {
		flac: !1,
		aac: !1,
		audioData: !1,
		dolby: !1,
		m4a: !1,
		mp3: !1,
		ogg: !1,
		opus: !1,
		wav: !1,
		webAudio: !1,
		webm: !1
	};
	function i() {
		if (typeof importScripts == "function") return r;
		r.audioData = !!window.Audio, r.webAudio = !!(window.AudioContext || window.webkitAudioContext);
		var e = document.createElement("audio"), t = !!e.canPlayType;
		try {
			if (t) {
				var i = function(t, n) {
					var r = e.canPlayType("audio/" + t).replace(/^no$/, "");
					return n ? !!(r || e.canPlayType("audio/" + n).replace(/^no$/, "")) : !!r;
				};
				if (r.ogg = i("ogg; codecs=\"vorbis\""), r.opus = i("ogg; codecs=\"opus\"", "opus"), r.mp3 = i("mpeg"), r.wav = i("wav"), r.m4a = i("x-m4a"), r.aac = i("aac"), r.flac = i("flac", "x-flac"), r.webm = i("webm; codecs=\"vorbis\""), e.canPlayType("audio/mp4; codecs=\"ec-3\"") !== "") {
					if (n.edge) r.dolby = !0;
					else if (n.safari && n.safariVersion >= 9 && /Mac OS X (\d+)_(\d+)/.test(navigator.userAgent)) {
						var a = parseInt(RegExp.$1, 10), o = parseInt(RegExp.$2, 10);
						(a === 10 && o >= 11 || a > 10) && (r.dolby = !0);
					}
				}
			}
		} catch {}
		return r;
	}
	t.exports = i();
})), gt = /* @__PURE__ */ e(((e, t) => {
	var n = V(), r = {
		h264: !1,
		hls: !1,
		mp4: !1,
		m4v: !1,
		ogg: !1,
		vp9: !1,
		webm: !1,
		hasRequestVideoFrame: !1
	};
	function i() {
		if (typeof importScripts == "function") return r;
		var e = document.createElement("video"), t = !!e.canPlayType, i = /^no$/;
		try {
			t && (e.canPlayType("video/ogg; codecs=\"theora\"").replace(i, "") && (r.ogg = !0), e.canPlayType("video/mp4; codecs=\"avc1.42E01E\"").replace(i, "") && (r.h264 = !0, r.mp4 = !0), e.canPlayType("video/x-m4v").replace(i, "") && (r.m4v = !0), e.canPlayType("video/webm; codecs=\"vp8, vorbis\"").replace(i, "") && (r.webm = !0), e.canPlayType("video/webm; codecs=\"vp9\"").replace(i, "") && (r.vp9 = !0), e.canPlayType("application/x-mpegURL; codecs=\"avc1.42E01E\"").replace(i, "") && (r.hls = !0));
		} catch {}
		return e.parentNode && e.parentNode.removeChild(e), r.getVideoURL = function(e) {
			Array.isArray(e) || (e = [e]);
			for (var t = 0; t < e.length; t++) {
				var i = n(e[t], "url", e[t]);
				if (i.indexOf("blob:") === 0) return {
					url: i,
					type: ""
				};
				var a = i.indexOf("data:") === 0 ? i.split(",")[0].match(/\/(.*?);/) : i.match(/\.([a-zA-Z0-9]+)($|\?)/);
				if (a = n(e[t], "type", a ? a[1] : "").toLowerCase(), r[a]) return {
					url: i,
					type: a
				};
			}
			return null;
		}, r;
	}
	t.exports = i();
})), _t = /* @__PURE__ */ e(((e, t) => {
	var n = {
		available: !1,
		cancel: "",
		keyboard: !1,
		request: ""
	};
	function r() {
		if (typeof importScripts == "function") return n;
		var e, t = "Fullscreen", r = "FullScreen", i = [
			"request" + t,
			"request" + r,
			"webkitRequest" + t,
			"webkitRequest" + r,
			"msRequest" + t,
			"msRequest" + r,
			"mozRequest" + r,
			"mozRequest" + t
		];
		for (e = 0; e < i.length; e++) if (document.documentElement[i[e]]) {
			n.available = !0, n.request = i[e];
			break;
		}
		var a = [
			"cancel" + r,
			"exit" + t,
			"webkitCancel" + r,
			"webkitExit" + t,
			"msCancel" + r,
			"msExit" + t,
			"mozCancel" + r,
			"mozExit" + t
		];
		if (n.available) {
			for (e = 0; e < a.length; e++) if (document[a[e]]) {
				n.cancel = a[e];
				break;
			}
		}
		return window.Element && Element.ALLOW_KEYBOARD_INPUT && !/ Version\/5\.1(?:\.\d+)? Safari\//.test(navigator.userAgent) && (n.keyboard = !0), Object.defineProperty(n, "active", { get: function() {
			return !!(document.fullscreenElement || document.webkitFullscreenElement || document.mozFullScreenElement || document.msFullscreenElement);
		} }), n;
	}
	t.exports = r();
})), vt = /* @__PURE__ */ e(((e, t) => {
	var n = ft(), r = {
		supportInverseAlpha: !1,
		supportNewBlendModes: !1
	};
	function i() {
		var e = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAQAAAABAQMAAADD8p2OAAAAA1BMVEX/", t = "AAAACklEQVQI12NgAAAAAgAB4iG8MwAAAABJRU5ErkJggg==", i = new Image();
		return i.onload = function() {
			var a = new Image();
			a.onload = function() {
				var e = n.create2D(a, 6).getContext("2d", { willReadFrequently: !0 });
				if (e.globalCompositeOperation = "multiply", e.drawImage(i, 0, 0), e.drawImage(a, 2, 0), !e.getImageData(2, 0, 1, 1)) return !1;
				var t = e.getImageData(2, 0, 1, 1).data;
				n.remove(a), r.supportNewBlendModes = t[0] === 255 && t[1] === 0 && t[2] === 0;
			}, a.src = e + "/wCKxvRF" + t;
		}, i.src = e + "AP804Oa6" + t, !1;
	}
	function a() {
		var e = n.create2D(this, 2).getContext("2d", { willReadFrequently: !0 });
		e.fillStyle = "rgba(10, 20, 30, 0.5)", e.fillRect(0, 0, 1, 1);
		var t = e.getImageData(0, 0, 1, 1);
		if (t === null) return !1;
		e.putImageData(t, 1, 0);
		var r = e.getImageData(1, 0, 1, 1), i = r.data[0] === t.data[0] && r.data[1] === t.data[1] && r.data[2] === t.data[2] && r.data[3] === t.data[3];
		return n.remove(this), i;
	}
	function o() {
		return typeof importScripts != "function" && document !== void 0 && (r.supportNewBlendModes = i(), r.supportInverseAlpha = a()), r;
	}
	t.exports = o();
})), yt = /* @__PURE__ */ e(((e, t) => {
	t.exports = {
		os: lt(),
		browser: ut(),
		features: pt(),
		input: mt(),
		audio: ht(),
		video: gt(),
		fullscreen: _t(),
		canvasFeatures: vt()
	};
})), bt = /* @__PURE__ */ e(((e, t) => {
	var n = yt();
	function r(e, t) {
		return String(e).localeCompare(t);
	}
	function i(e, t) {
		var n = e.length;
		if (n <= 1) return e;
		for (var r = Array(n), i = 1; i < n; i *= 2) {
			a(e, t, i, r);
			var o = e;
			e = r, r = o;
		}
		return e;
	}
	function a(e, t, n, r) {
		for (var i = e.length, a = 0, o = n * 2, s = 0, c, l, u, d; s < i; s += o) for (c = s + n, l = c + n, c > i && (c = i), l > i && (l = i), u = s, d = c;;) if (u < c && d < l) t(e[u], e[d]) <= 0 ? r[a++] = e[u++] : r[a++] = e[d++];
		else if (u < c) r[a++] = e[u++];
		else if (d < l) r[a++] = e[d++];
		else break;
	}
	t.exports = function(e, t) {
		if (t === void 0 && (t = r), !e || e.length < 2) return e;
		if (n.features.stableSort) return e.sort(t);
		var o = i(e, t);
		return o !== e && a(o, null, e.length, e), e;
	};
})), xt = /* @__PURE__ */ e(((e, t) => {
	t.exports = function(e, t, n) {
		if (t === n) return e;
		var r = e.indexOf(t), i = e.indexOf(n);
		if (r < 0 || i < 0) throw Error("Supplied items must be elements of the same array");
		return e[r] = n, e[i] = t, e;
	};
})), St = /* @__PURE__ */ e(((e, t) => {
	t.exports = {
		Matrix: Ne(),
		Add: Pe(),
		AddAt: Fe(),
		BringToTop: Ie(),
		CountAllMatching: Re(),
		Each: ze(),
		EachInRange: Be(),
		FindClosestInSorted: x(),
		Flatten: Ve(),
		GetAll: He(),
		GetFirst: Ue(),
		GetRandom: We(),
		MoveDown: Ge(),
		MoveTo: Ke(),
		MoveUp: qe(),
		MoveAbove: Je(),
		MoveBelow: Ye(),
		NumberArray: ie(),
		NumberArrayStep: Ze(),
		QuickSelect: Qe(),
		Range: et(),
		Remove: nt(),
		RemoveAt: rt(),
		RemoveBetween: it(),
		RemoveRandomElement: at(),
		Replace: ot(),
		RotateLeft: Ae(),
		RotateRight: je(),
		SafeRange: Le(),
		SendToBack: st(),
		SetAll: ct(),
		Shuffle: $e(),
		SortByDigits: w(),
		SpliceOne: tt(),
		StableSort: bt(),
		Swap: xt()
	};
})), Ct = /* @__PURE__ */ e(((e, t) => {
	var n = St();
	t.exports = {
		_depth: 0,
		depth: {
			get: function() {
				return this._depth;
			},
			set: function(e) {
				this.displayList && this.displayList.queueDepthSort(), this._depth = e;
			}
		},
		setDepth: function(e) {
			return e === void 0 && (e = 0), this.depth = e, this;
		},
		setToTop: function() {
			var e = this.getDisplayList();
			return e && n.BringToTop(e, this), this;
		},
		setToBack: function() {
			var e = this.getDisplayList();
			return e && n.SendToBack(e, this), this;
		},
		setAbove: function(e) {
			var t = this.getDisplayList();
			return t && e && n.MoveAbove(t, this, e), this;
		},
		setBelow: function(e) {
			var t = this.getDisplayList();
			return t && e && n.MoveBelow(t, this, e), this;
		}
	};
})), wt = /* @__PURE__ */ e(((e, t) => {
	t.exports = {
		flipX: !1,
		flipY: !1,
		toggleFlipX: function() {
			return this.flipX = !this.flipX, this;
		},
		toggleFlipY: function() {
			return this.flipY = !this.flipY, this;
		},
		setFlipX: function(e) {
			return this.flipX = e, this;
		},
		setFlipY: function(e) {
			return this.flipY = e, this;
		},
		setFlip: function(e, t) {
			return this.flipX = e, this.flipY = t, this;
		},
		resetFlip: function() {
			return this.flipX = !1, this.flipY = !1, this;
		}
	};
})), U = /* @__PURE__ */ e(((e, t) => {
	t.exports = {
		GLOW: 4,
		SHADOW: 5,
		PIXELATE: 6,
		VIGNETTE: 7,
		SHINE: 8,
		BLUR: 9,
		GRADIENT: 12,
		BLOOM: 13,
		COLOR_MATRIX: 14,
		CIRCLE: 15,
		BARREL: 16,
		DISPLACEMENT: 17,
		WIPE: 18,
		BOKEH: 19
	};
})), W = /* @__PURE__ */ e(((e, t) => {
	t.exports = new (c())({
		initialize: function(e, t) {
			this.type = e, this.gameObject = t, this.active = !0;
		},
		setActive: function(e) {
			return this.active = e, this;
		},
		destroy: function() {
			this.gameObject = null, this.active = !1;
		}
	});
})), Tt = /* @__PURE__ */ e(((e, t) => {
	var n = c(), r = W(), i = U();
	t.exports = new n({
		Extends: r,
		initialize: function(e, t) {
			t === void 0 && (t = 1), r.call(this, i.BARREL, e), this.amount = t;
		}
	});
})), Et = /* @__PURE__ */ e(((e, t) => {
	var n = c(), r = W(), i = U();
	t.exports = new n({
		Extends: r,
		initialize: function(e, t, n, a, o, s, c) {
			n === void 0 && (n = 1), a === void 0 && (a = 1), o === void 0 && (o = 1), s === void 0 && (s = 1), c === void 0 && (c = 4), r.call(this, i.BLOOM, e), this.steps = c, this.offsetX = n, this.offsetY = a, this.blurStrength = o, this.strength = s, this.glcolor = [
				1,
				1,
				1
			], t != null && (this.color = t);
		},
		color: {
			get: function() {
				var e = this.glcolor;
				return (e[0] * 255 << 16) + (e[1] * 255 << 8) + (e[2] * 255 | 0);
			},
			set: function(e) {
				var t = this.glcolor;
				t[0] = (e >> 16 & 255) / 255, t[1] = (e >> 8 & 255) / 255, t[2] = (e & 255) / 255;
			}
		}
	});
})), Dt = /* @__PURE__ */ e(((e, t) => {
	var n = c(), r = W(), i = U();
	t.exports = new n({
		Extends: r,
		initialize: function(e, t, n, a, o, s, c) {
			t === void 0 && (t = 0), n === void 0 && (n = 2), a === void 0 && (a = 2), o === void 0 && (o = 1), c === void 0 && (c = 4), r.call(this, i.BLUR, e), this.quality = t, this.x = n, this.y = a, this.steps = c, this.strength = o, this.glcolor = [
				1,
				1,
				1
			], s != null && (this.color = s);
		},
		color: {
			get: function() {
				var e = this.glcolor;
				return (e[0] * 255 << 16) + (e[1] * 255 << 8) + (e[2] * 255 | 0);
			},
			set: function(e) {
				var t = this.glcolor;
				t[0] = (e >> 16 & 255) / 255, t[1] = (e >> 8 & 255) / 255, t[2] = (e & 255) / 255;
			}
		}
	});
})), Ot = /* @__PURE__ */ e(((e, t) => {
	var n = c(), r = W(), i = U();
	t.exports = new n({
		Extends: r,
		initialize: function(e, t, n, a, o, s, c, l) {
			t === void 0 && (t = .5), n === void 0 && (n = 1), a === void 0 && (a = .2), o === void 0 && (o = !1), s === void 0 && (s = 1), c === void 0 && (c = 1), l === void 0 && (l = 1), r.call(this, i.BOKEH, e), this.radius = t, this.amount = n, this.contrast = a, this.isTiltShift = o, this.strength = l, this.blurX = s, this.blurY = c;
		}
	});
})), kt = /* @__PURE__ */ e(((e, t) => {
	var n = c(), r = W(), i = U();
	t.exports = new n({
		Extends: r,
		initialize: function(e, t, n, a, o, s) {
			t === void 0 && (t = 8), o === void 0 && (o = 1), s === void 0 && (s = .005), r.call(this, i.CIRCLE, e), this.scale = o, this.feather = s, this.thickness = t, this.glcolor = [
				1,
				.2,
				.7
			], this.glcolor2 = [
				1,
				0,
				0,
				.4
			], n != null && (this.color = n), a != null && (this.backgroundColor = a);
		},
		color: {
			get: function() {
				var e = this.glcolor;
				return (e[0] * 255 << 16) + (e[1] * 255 << 8) + (e[2] * 255 | 0);
			},
			set: function(e) {
				var t = this.glcolor;
				t[0] = (e >> 16 & 255) / 255, t[1] = (e >> 8 & 255) / 255, t[2] = (e & 255) / 255;
			}
		},
		backgroundColor: {
			get: function() {
				var e = this.glcolor2;
				return (e[0] * 255 << 16) + (e[1] * 255 << 8) + (e[2] * 255 | 0);
			},
			set: function(e) {
				var t = this.glcolor2;
				t[0] = (e >> 16 & 255) / 255, t[1] = (e >> 8 & 255) / 255, t[2] = (e & 255) / 255;
			}
		},
		backgroundAlpha: {
			get: function() {
				return this.glcolor2[3];
			},
			set: function(e) {
				this.glcolor2[3] = e;
			}
		}
	});
})), At = /* @__PURE__ */ e(((e, t) => {
	var n = c(), r = /* @__PURE__ */ new Float32Array(20), i = new n({
		initialize: function() {
			this._matrix = /* @__PURE__ */ new Float32Array(20), this.alpha = 1, this._dirty = !0, this._data = /* @__PURE__ */ new Float32Array(20), this.reset();
		},
		set: function(e) {
			return this._matrix.set(e), this._dirty = !0, this;
		},
		reset: function() {
			var e = this._matrix;
			return e.fill(0), e[0] = 1, e[6] = 1, e[12] = 1, e[18] = 1, this.alpha = 1, this._dirty = !0, this;
		},
		getData: function() {
			var e = this._data;
			return this._dirty &&= (e.set(this._matrix), e[4] /= 255, e[9] /= 255, e[14] /= 255, e[19] /= 255, !1), e;
		},
		brightness: function(e, t) {
			e === void 0 && (e = 0), t === void 0 && (t = !1);
			var n = e;
			return this.multiply([
				n,
				0,
				0,
				0,
				0,
				0,
				n,
				0,
				0,
				0,
				0,
				0,
				n,
				0,
				0,
				0,
				0,
				0,
				1,
				0
			], t);
		},
		saturate: function(e, t) {
			e === void 0 && (e = 0), t === void 0 && (t = !1);
			var n = e * 2 / 3 + 1, r = (n - 1) * -.5;
			return this.multiply([
				n,
				r,
				r,
				0,
				0,
				r,
				n,
				r,
				0,
				0,
				r,
				r,
				n,
				0,
				0,
				0,
				0,
				0,
				1,
				0
			], t);
		},
		desaturate: function(e) {
			return e === void 0 && (e = !1), this.saturate(-1, e);
		},
		hue: function(e, t) {
			e === void 0 && (e = 0), t === void 0 && (t = !1), e = e / 180 * Math.PI;
			var n = Math.cos(e), r = Math.sin(e), i = .213, a = .715, o = .072;
			return this.multiply([
				i + n * (1 - i) + r * -i,
				a + n * -a + r * -a,
				o + n * -o + r * (1 - o),
				0,
				0,
				i + n * -i + r * .143,
				a + n * (1 - a) + r * .14,
				o + n * -o + r * -.283,
				0,
				0,
				i + n * -i + r * -(1 - i),
				a + n * -a + r * a,
				o + n * (1 - o) + r * o,
				0,
				0,
				0,
				0,
				0,
				1,
				0
			], t);
		},
		grayscale: function(e, t) {
			return e === void 0 && (e = 1), t === void 0 && (t = !1), this.saturate(-e, t);
		},
		blackWhite: function(e) {
			return e === void 0 && (e = !1), this.multiply(i.BLACK_WHITE, e);
		},
		contrast: function(e, t) {
			e === void 0 && (e = 0), t === void 0 && (t = !1);
			var n = e + 1, r = -.5 * (n - 1);
			return this.multiply([
				n,
				0,
				0,
				0,
				r,
				0,
				n,
				0,
				0,
				r,
				0,
				0,
				n,
				0,
				r,
				0,
				0,
				0,
				1,
				0
			], t);
		},
		negative: function(e) {
			return e === void 0 && (e = !1), this.multiply(i.NEGATIVE, e);
		},
		desaturateLuminance: function(e) {
			return e === void 0 && (e = !1), this.multiply(i.DESATURATE_LUMINANCE, e);
		},
		sepia: function(e) {
			return e === void 0 && (e = !1), this.multiply(i.SEPIA, e);
		},
		night: function(e, t) {
			return e === void 0 && (e = .1), t === void 0 && (t = !1), this.multiply([
				e * -2,
				-e,
				0,
				0,
				0,
				-e,
				0,
				e,
				0,
				0,
				0,
				e,
				e * 2,
				0,
				0,
				0,
				0,
				0,
				1,
				0
			], t);
		},
		lsd: function(e) {
			return e === void 0 && (e = !1), this.multiply(i.LSD, e);
		},
		brown: function(e) {
			return e === void 0 && (e = !1), this.multiply(i.BROWN, e);
		},
		vintagePinhole: function(e) {
			return e === void 0 && (e = !1), this.multiply(i.VINTAGE, e);
		},
		kodachrome: function(e) {
			return e === void 0 && (e = !1), this.multiply(i.KODACHROME, e);
		},
		technicolor: function(e) {
			return e === void 0 && (e = !1), this.multiply(i.TECHNICOLOR, e);
		},
		polaroid: function(e) {
			return e === void 0 && (e = !1), this.multiply(i.POLAROID, e);
		},
		shiftToBGR: function(e) {
			return e === void 0 && (e = !1), this.multiply(i.SHIFT_BGR, e);
		},
		multiply: function(e, t) {
			t === void 0 && (t = !1), t || this.reset();
			var n = this._matrix, i = r;
			return i.set(n), n.set([
				i[0] * e[0] + i[1] * e[5] + i[2] * e[10] + i[3] * e[15],
				i[0] * e[1] + i[1] * e[6] + i[2] * e[11] + i[3] * e[16],
				i[0] * e[2] + i[1] * e[7] + i[2] * e[12] + i[3] * e[17],
				i[0] * e[3] + i[1] * e[8] + i[2] * e[13] + i[3] * e[18],
				i[0] * e[4] + i[1] * e[9] + i[2] * e[14] + i[3] * e[19] + i[4],
				i[5] * e[0] + i[6] * e[5] + i[7] * e[10] + i[8] * e[15],
				i[5] * e[1] + i[6] * e[6] + i[7] * e[11] + i[8] * e[16],
				i[5] * e[2] + i[6] * e[7] + i[7] * e[12] + i[8] * e[17],
				i[5] * e[3] + i[6] * e[8] + i[7] * e[13] + i[8] * e[18],
				i[5] * e[4] + i[6] * e[9] + i[7] * e[14] + i[8] * e[19] + i[9],
				i[10] * e[0] + i[11] * e[5] + i[12] * e[10] + i[13] * e[15],
				i[10] * e[1] + i[11] * e[6] + i[12] * e[11] + i[13] * e[16],
				i[10] * e[2] + i[11] * e[7] + i[12] * e[12] + i[13] * e[17],
				i[10] * e[3] + i[11] * e[8] + i[12] * e[13] + i[13] * e[18],
				i[10] * e[4] + i[11] * e[9] + i[12] * e[14] + i[13] * e[19] + i[14],
				i[15] * e[0] + i[16] * e[5] + i[17] * e[10] + i[18] * e[15],
				i[15] * e[1] + i[16] * e[6] + i[17] * e[11] + i[18] * e[16],
				i[15] * e[2] + i[16] * e[7] + i[17] * e[12] + i[18] * e[17],
				i[15] * e[3] + i[16] * e[8] + i[17] * e[13] + i[18] * e[18],
				i[15] * e[4] + i[16] * e[9] + i[17] * e[14] + i[18] * e[19] + i[19]
			]), this._dirty = !0, this;
		}
	});
	i.BLACK_WHITE = [
		.3,
		.6,
		.1,
		0,
		0,
		.3,
		.6,
		.1,
		0,
		0,
		.3,
		.6,
		.1,
		0,
		0,
		0,
		0,
		0,
		1,
		0
	], i.NEGATIVE = [
		-1,
		0,
		0,
		1,
		0,
		0,
		-1,
		0,
		1,
		0,
		0,
		0,
		-1,
		1,
		0,
		0,
		0,
		0,
		1,
		0
	], i.DESATURATE_LUMINANCE = [
		.2764723,
		.929708,
		.0938197,
		0,
		-37.1,
		.2764723,
		.929708,
		.0938197,
		0,
		-37.1,
		.2764723,
		.929708,
		.0938197,
		0,
		-37.1,
		0,
		0,
		0,
		1,
		0
	], i.SEPIA = [
		.393,
		.7689999,
		.18899999,
		0,
		0,
		.349,
		.6859999,
		.16799999,
		0,
		0,
		.272,
		.5339999,
		.13099999,
		0,
		0,
		0,
		0,
		0,
		1,
		0
	], i.LSD = [
		2,
		-.4,
		.5,
		0,
		0,
		-.5,
		2,
		-.4,
		0,
		0,
		-.4,
		-.5,
		3,
		0,
		0,
		0,
		0,
		0,
		1,
		0
	], i.BROWN = [
		.5997023498159715,
		.34553243048391263,
		-.2708298674538042,
		0,
		47.43192855600873,
		-.037703249837783157,
		.8609577587992641,
		.15059552388459913,
		0,
		-36.96841498319127,
		.24113635128153335,
		-.07441037908422492,
		.44972182064877153,
		0,
		-7.562075277591283,
		0,
		0,
		0,
		1,
		0
	], i.VINTAGE = [
		.6279345635605994,
		.3202183420819367,
		-.03965408211312453,
		0,
		9.651285835294123,
		.02578397704808868,
		.6441188644374771,
		.03259127616149294,
		0,
		7.462829176470591,
		.0466055556782719,
		-.0851232987247891,
		.5241648018700465,
		0,
		5.159190588235296,
		0,
		0,
		0,
		1,
		0
	], i.KODACHROME = [
		1.1285582396593525,
		-.3967382283601348,
		-.03992559172921793,
		0,
		63.72958762196502,
		-.16404339962244616,
		1.0835251566291304,
		-.05498805115633132,
		0,
		24.732407896706203,
		-.16786010706155763,
		-.5603416277695248,
		1.6014850761964943,
		0,
		35.62982807460946,
		0,
		0,
		0,
		1,
		0
	], i.TECHNICOLOR = [
		1.9125277891456083,
		-.8545344976951645,
		-.09155508482755585,
		0,
		11.793603434377337,
		-.3087833385928097,
		1.7658908555458428,
		-.10601743074722245,
		0,
		-70.35205161461398,
		-.231103377548616,
		-.7501899197440212,
		1.847597816108189,
		0,
		30.950940869491138,
		0,
		0,
		0,
		1,
		0
	], i.POLAROID = [
		1.438,
		-.062,
		-.062,
		0,
		0,
		-.122,
		1.378,
		-.122,
		0,
		0,
		-.016,
		-.016,
		1.483,
		0,
		0,
		0,
		0,
		0,
		1,
		0
	], i.SHIFT_BGR = [
		0,
		0,
		1,
		0,
		0,
		0,
		1,
		0,
		0,
		0,
		1,
		0,
		0,
		0,
		0,
		0,
		0,
		0,
		1,
		0
	], t.exports = i;
})), jt = /* @__PURE__ */ e(((e, t) => {
	var n = c(), r = At(), i = U();
	t.exports = new n({
		Extends: r,
		initialize: function(e) {
			r.call(this), this.type = i.COLOR_MATRIX, this.gameObject = e, this.active = !0;
		},
		destroy: function() {
			this.gameObject = null, this._matrix = null, this._data = null;
		}
	});
})), Mt = /* @__PURE__ */ e(((e, t) => {
	var n = c(), r = W(), i = U();
	t.exports = new n({
		Extends: r,
		initialize: function(e, t, n, a) {
			t === void 0 && (t = "__WHITE"), n === void 0 && (n = .005), a === void 0 && (a = .005), r.call(this, i.DISPLACEMENT, e), this.x = n, this.y = a, this.glTexture, this.setTexture(t);
		},
		setTexture: function(e) {
			var t = this.gameObject.scene.sys.textures.getFrame(e);
			return t && (this.glTexture = t.glTexture), this;
		}
	});
})), Nt = /* @__PURE__ */ e(((e, t) => {
	var n = c(), r = W(), i = U();
	t.exports = new n({
		Extends: r,
		initialize: function(e, t, n, a, o) {
			n === void 0 && (n = 4), a === void 0 && (a = 0), o === void 0 && (o = !1), r.call(this, i.GLOW, e), this.outerStrength = n, this.innerStrength = a, this.knockout = o, this.glcolor = [
				1,
				1,
				1,
				1
			], t !== void 0 && (this.color = t);
		},
		color: {
			get: function() {
				var e = this.glcolor;
				return (e[0] * 255 << 16) + (e[1] * 255 << 8) + (e[2] * 255 | 0);
			},
			set: function(e) {
				var t = this.glcolor;
				t[0] = (e >> 16 & 255) / 255, t[1] = (e >> 8 & 255) / 255, t[2] = (e & 255) / 255;
			}
		}
	});
})), Pt = /* @__PURE__ */ e(((e, t) => {
	var n = c(), r = W(), i = U();
	t.exports = new n({
		Extends: r,
		initialize: function(e, t, n, a, o, s, c, l, u) {
			a === void 0 && (a = .2), o === void 0 && (o = 0), s === void 0 && (s = 0), c === void 0 && (c = 0), l === void 0 && (l = 1), u === void 0 && (u = 0), r.call(this, i.GRADIENT, e), this.alpha = a, this.size = u, this.fromX = o, this.fromY = s, this.toX = c, this.toY = l, this.glcolor1 = [
				255,
				0,
				0
			], this.glcolor2 = [
				0,
				255,
				0
			], t != null && (this.color1 = t), n != null && (this.color2 = n);
		},
		color1: {
			get: function() {
				var e = this.glcolor1;
				return (e[0] << 16) + (e[1] << 8) + (e[2] | 0);
			},
			set: function(e) {
				var t = this.glcolor1;
				t[0] = e >> 16 & 255, t[1] = e >> 8 & 255, t[2] = e & 255;
			}
		},
		color2: {
			get: function() {
				var e = this.glcolor2;
				return (e[0] << 16) + (e[1] << 8) + (e[2] | 0);
			},
			set: function(e) {
				var t = this.glcolor2;
				t[0] = e >> 16 & 255, t[1] = e >> 8 & 255, t[2] = e & 255;
			}
		}
	});
})), Ft = /* @__PURE__ */ e(((e, t) => {
	var n = c(), r = W(), i = U();
	t.exports = new n({
		Extends: r,
		initialize: function(e, t) {
			t === void 0 && (t = 1), r.call(this, i.PIXELATE, e), this.amount = t;
		}
	});
})), It = /* @__PURE__ */ e(((e, t) => {
	var n = c(), r = W(), i = U();
	t.exports = new n({
		Extends: r,
		initialize: function(e, t, n, a, o, s, c, l) {
			t === void 0 && (t = 0), n === void 0 && (n = 0), a === void 0 && (a = .1), o === void 0 && (o = 1), c === void 0 && (c = 6), l === void 0 && (l = 1), r.call(this, i.SHADOW, e), this.x = t, this.y = n, this.decay = a, this.power = o, this.glcolor = [
				0,
				0,
				0,
				1
			], this.samples = c, this.intensity = l, s !== void 0 && (this.color = s);
		},
		color: {
			get: function() {
				var e = this.glcolor;
				return (e[0] * 255 << 16) + (e[1] * 255 << 8) + (e[2] * 255 | 0);
			},
			set: function(e) {
				var t = this.glcolor;
				t[0] = (e >> 16 & 255) / 255, t[1] = (e >> 8 & 255) / 255, t[2] = (e & 255) / 255;
			}
		}
	});
})), Lt = /* @__PURE__ */ e(((e, t) => {
	var n = c(), r = W(), i = U();
	t.exports = new n({
		Extends: r,
		initialize: function(e, t, n, a, o) {
			t === void 0 && (t = .5), n === void 0 && (n = .5), a === void 0 && (a = 3), o === void 0 && (o = !1), r.call(this, i.SHINE, e), this.speed = t, this.lineWidth = n, this.gradient = a, this.reveal = o;
		}
	});
})), Rt = /* @__PURE__ */ e(((e, t) => {
	var n = c(), r = W(), i = U();
	t.exports = new n({
		Extends: r,
		initialize: function(e, t, n, a, o) {
			t === void 0 && (t = .5), n === void 0 && (n = .5), a === void 0 && (a = .5), o === void 0 && (o = .5), r.call(this, i.VIGNETTE, e), this.x = t, this.y = n, this.radius = a, this.strength = o;
		}
	});
})), zt = /* @__PURE__ */ e(((e, t) => {
	var n = c(), r = W(), i = U();
	t.exports = new n({
		Extends: r,
		initialize: function(e, t, n, a, o) {
			t === void 0 && (t = .1), n === void 0 && (n = 0), a === void 0 && (a = 0), o === void 0 && (o = !1), r.call(this, i.WIPE, e), this.progress = 0, this.wipeWidth = t, this.direction = n, this.axis = a, this.reveal = o;
		}
	});
})), Bt = /* @__PURE__ */ e(((e, t) => {
	var n = o(), r = U(), i = {
		Barrel: Tt(),
		Controller: W(),
		Bloom: Et(),
		Blur: Dt(),
		Bokeh: Ot(),
		Circle: kt(),
		ColorMatrix: jt(),
		Displacement: Mt(),
		Glow: Nt(),
		Gradient: Pt(),
		Pixelate: Ft(),
		Shadow: It(),
		Shine: Lt(),
		Vignette: Rt(),
		Wipe: zt()
	};
	i = n(!1, i, r), t.exports = i;
})), Vt = /* @__PURE__ */ e(((e, t) => {
	var n = c(), r = Bt(), i = tt();
	t.exports = new n({
		initialize: function(e, t) {
			this.gameObject = e, this.isPost = t, this.enabled = !1, this.list = [], this.padding = 0;
		},
		setPadding: function(e) {
			return e === void 0 && (e = 0), this.padding = e, this.gameObject;
		},
		onFXCopy: function() {},
		onFX: function() {},
		enable: function(e) {
			if (!this.isPost) {
				var t = this.gameObject.scene.sys.renderer;
				t && t.pipelines ? (this.gameObject.pipeline = t.pipelines.FX_PIPELINE, e !== void 0 && (this.padding = e), this.enabled = !0) : this.enabled = !1;
			}
		},
		clear: function() {
			if (this.isPost) this.gameObject.resetPostPipeline(!0);
			else {
				for (var e = this.list, t = 0; t < e.length; t++) e[t].destroy();
				this.list = [];
			}
			return this.enabled = !1, this.gameObject;
		},
		remove: function(e) {
			var t;
			if (this.isPost) {
				var n = this.gameObject.getPostPipeline(String(e.type));
				for (Array.isArray(n) || (n = [n]), t = 0; t < n.length; t++) {
					var r = n[t];
					if (r.controller === e) {
						this.gameObject.removePostPipeline(r), e.destroy();
						break;
					}
				}
			} else {
				var a = this.list;
				for (t = 0; t < a.length; t++) a[t] === e && (i(a, t), e.destroy());
			}
			return this.gameObject;
		},
		disable: function(e) {
			return e === void 0 && (e = !1), this.isPost || this.gameObject.resetPipeline(), this.enabled = !1, e && this.clear(), this.gameObject;
		},
		add: function(e, t) {
			if (this.isPost) {
				var n = String(e.type);
				this.gameObject.setPostPipeline(n, t);
				var r = this.gameObject.getPostPipeline(n);
				if (r) return Array.isArray(r) && (r = r.pop()), r && (r.controller = e), e;
			} else return this.enabled || this.enable(), this.list.push(e), e;
		},
		addGlow: function(e, t, n, i, a, o) {
			return this.add(new r.Glow(this.gameObject, e, t, n, i), {
				quality: a,
				distance: o
			});
		},
		addShadow: function(e, t, n, i, a, o, s) {
			return this.add(new r.Shadow(this.gameObject, e, t, n, i, a, o, s));
		},
		addPixelate: function(e) {
			return this.add(new r.Pixelate(this.gameObject, e));
		},
		addVignette: function(e, t, n, i) {
			return this.add(new r.Vignette(this.gameObject, e, t, n, i));
		},
		addShine: function(e, t, n, i) {
			return this.add(new r.Shine(this.gameObject, e, t, n, i));
		},
		addBlur: function(e, t, n, i, a, o) {
			return this.add(new r.Blur(this.gameObject, e, t, n, i, a, o));
		},
		addGradient: function(e, t, n, i, a, o, s, c) {
			return this.add(new r.Gradient(this.gameObject, e, t, n, i, a, o, s, c));
		},
		addBloom: function(e, t, n, i, a, o) {
			return this.add(new r.Bloom(this.gameObject, e, t, n, i, a, o));
		},
		addColorMatrix: function() {
			return this.add(new r.ColorMatrix(this.gameObject));
		},
		addCircle: function(e, t, n, i, a) {
			return this.add(new r.Circle(this.gameObject, e, t, n, i, a));
		},
		addBarrel: function(e) {
			return this.add(new r.Barrel(this.gameObject, e));
		},
		addDisplacement: function(e, t, n) {
			return this.add(new r.Displacement(this.gameObject, e, t, n));
		},
		addWipe: function(e, t, n) {
			return this.add(new r.Wipe(this.gameObject, e, t, n));
		},
		addReveal: function(e, t, n) {
			return this.add(new r.Wipe(this.gameObject, e, t, n, !0));
		},
		addBokeh: function(e, t, n) {
			return this.add(new r.Bokeh(this.gameObject, e, t, n));
		},
		addTiltShift: function(e, t, n, i, a, o) {
			return this.add(new r.Bokeh(this.gameObject, e, t, n, !0, i, a, o));
		},
		destroy: function() {
			this.clear(), this.gameObject = null;
		}
	});
})), Ht = /* @__PURE__ */ e(((e, t) => {
	t.exports = function(e, t, n) {
		return e.width <= 0 || e.height <= 0 ? !1 : e.x <= t && e.x + e.width >= t && e.y <= n && e.y + e.height >= n;
	};
})), Ut = /* @__PURE__ */ e(((e, t) => {
	t.exports = function(e) {
		return 2 * (e.width + e.height);
	};
})), Wt = /* @__PURE__ */ e(((e, t) => {
	t.exports = {
		CIRCLE: 0,
		ELLIPSE: 1,
		LINE: 2,
		POINT: 3,
		POLYGON: 4,
		RECTANGLE: 5,
		TRIANGLE: 6
	};
})), G = /* @__PURE__ */ e(((e, t) => {
	var n = c(), r = Wt();
	t.exports = new n({
		initialize: function(e, t) {
			e === void 0 && (e = 0), t === void 0 && (t = e), this.type = r.POINT, this.x = e, this.y = t;
		},
		setTo: function(e, t) {
			return e === void 0 && (e = 0), t === void 0 && (t = e), this.x = e, this.y = t, this;
		}
	});
})), Gt = /* @__PURE__ */ e(((e, t) => {
	var n = Ut(), r = G();
	t.exports = function(e, t, i) {
		if (i === void 0 && (i = new r()), t <= 0 || t >= 1) return i.x = e.x, i.y = e.y, i;
		var a = n(e) * t;
		return t > .5 ? (a -= e.width + e.height, a <= e.width ? (i.x = e.right - a, i.y = e.bottom) : (i.x = e.x, i.y = e.bottom - (a - e.width))) : a <= e.width ? (i.x = e.x + a, i.y = e.y) : (i.x = e.right, i.y = e.y + (a - e.width)), i;
	};
})), Kt = /* @__PURE__ */ e(((e, t) => {
	var n = Gt(), r = Ut();
	t.exports = function(e, t, i, a) {
		a === void 0 && (a = []), !t && i > 0 && (t = r(e) / i);
		for (var o = 0; o < t; o++) {
			var s = o / t;
			a.push(n(e, s));
		}
		return a;
	};
})), qt = /* @__PURE__ */ e(((e, t) => {
	var n = G();
	t.exports = function(e, t, r) {
		return r === void 0 && (r = new n()), r.x = e.x1 + (e.x2 - e.x1) * t, r.y = e.y1 + (e.y2 - e.y1) * t, r;
	};
})), Jt = /* @__PURE__ */ e(((e, t) => {
	t.exports = function(e) {
		return Math.sqrt((e.x2 - e.x1) * (e.x2 - e.x1) + (e.y2 - e.y1) * (e.y2 - e.y1));
	};
})), Yt = /* @__PURE__ */ e(((e, t) => {
	var n = Jt(), r = G();
	t.exports = function(e, t, i, a) {
		a === void 0 && (a = []), !t && i > 0 && (t = n(e) / i);
		for (var o = e.x1, s = e.y1, c = e.x2, l = e.y2, u = 0; u < t; u++) {
			var d = u / t, f = o + (c - o) * d, p = s + (l - s) * d;
			a.push(new r(f, p));
		}
		return a;
	};
})), Xt = /* @__PURE__ */ e(((e, t) => {
	var n = G();
	t.exports = function(e, t) {
		t === void 0 && (t = new n());
		var r = Math.random();
		return t.x = e.x1 + r * (e.x2 - e.x1), t.y = e.y1 + r * (e.y2 - e.y1), t;
	};
})), Zt = /* @__PURE__ */ e(((e, t) => {
	t.exports = function(e, t, n) {
		return n === void 0 && (n = 1e-4), Math.abs(e - t) < n;
	};
})), K = /* @__PURE__ */ e(((e, t) => {
	var n = c(), r = Zt(), i = new n({
		initialize: function(e, t) {
			this.x = 0, this.y = 0, typeof e == "object" ? (this.x = e.x || 0, this.y = e.y || 0) : (t === void 0 && (t = e), this.x = e || 0, this.y = t || 0);
		},
		clone: function() {
			return new i(this.x, this.y);
		},
		copy: function(e) {
			return this.x = e.x || 0, this.y = e.y || 0, this;
		},
		setFromObject: function(e) {
			return this.x = e.x || 0, this.y = e.y || 0, this;
		},
		set: function(e, t) {
			return t === void 0 && (t = e), this.x = e, this.y = t, this;
		},
		setTo: function(e, t) {
			return this.set(e, t);
		},
		setToPolar: function(e, t) {
			return t ??= 1, this.x = Math.cos(e) * t, this.y = Math.sin(e) * t, this;
		},
		equals: function(e) {
			return this.x === e.x && this.y === e.y;
		},
		fuzzyEquals: function(e, t) {
			return r(this.x, e.x, t) && r(this.y, e.y, t);
		},
		angle: function() {
			var e = Math.atan2(this.y, this.x);
			return e < 0 && (e += 2 * Math.PI), e;
		},
		setAngle: function(e) {
			return this.setToPolar(e, this.length());
		},
		add: function(e) {
			return this.x += e.x, this.y += e.y, this;
		},
		subtract: function(e) {
			return this.x -= e.x, this.y -= e.y, this;
		},
		multiply: function(e) {
			return this.x *= e.x, this.y *= e.y, this;
		},
		scale: function(e) {
			return isFinite(e) ? (this.x *= e, this.y *= e) : (this.x = 0, this.y = 0), this;
		},
		divide: function(e) {
			return this.x /= e.x, this.y /= e.y, this;
		},
		negate: function() {
			return this.x = -this.x, this.y = -this.y, this;
		},
		distance: function(e) {
			var t = e.x - this.x, n = e.y - this.y;
			return Math.sqrt(t * t + n * n);
		},
		distanceSq: function(e) {
			var t = e.x - this.x, n = e.y - this.y;
			return t * t + n * n;
		},
		length: function() {
			var e = this.x, t = this.y;
			return Math.sqrt(e * e + t * t);
		},
		setLength: function(e) {
			return this.normalize().scale(e);
		},
		lengthSq: function() {
			var e = this.x, t = this.y;
			return e * e + t * t;
		},
		normalize: function() {
			var e = this.x, t = this.y, n = e * e + t * t;
			return n > 0 && (n = 1 / Math.sqrt(n), this.x = e * n, this.y = t * n), this;
		},
		normalizeRightHand: function() {
			var e = this.x;
			return this.x = this.y * -1, this.y = e, this;
		},
		normalizeLeftHand: function() {
			var e = this.x;
			return this.x = this.y, this.y = e * -1, this;
		},
		dot: function(e) {
			return this.x * e.x + this.y * e.y;
		},
		cross: function(e) {
			return this.x * e.y - this.y * e.x;
		},
		lerp: function(e, t) {
			t === void 0 && (t = 0);
			var n = this.x, r = this.y;
			return this.x = n + t * (e.x - n), this.y = r + t * (e.y - r), this;
		},
		transformMat3: function(e) {
			var t = this.x, n = this.y, r = e.val;
			return this.x = r[0] * t + r[3] * n + r[6], this.y = r[1] * t + r[4] * n + r[7], this;
		},
		transformMat4: function(e) {
			var t = this.x, n = this.y, r = e.val;
			return this.x = r[0] * t + r[4] * n + r[12], this.y = r[1] * t + r[5] * n + r[13], this;
		},
		reset: function() {
			return this.x = 0, this.y = 0, this;
		},
		limit: function(e) {
			var t = this.length();
			return t && t > e && this.scale(e / t), this;
		},
		reflect: function(e) {
			return e = e.clone().normalize(), this.subtract(e.scale(2 * this.dot(e)));
		},
		mirror: function(e) {
			return this.reflect(e).negate();
		},
		rotate: function(e) {
			var t = Math.cos(e), n = Math.sin(e);
			return this.set(t * this.x - n * this.y, n * this.x + t * this.y);
		},
		project: function(e) {
			var t = this.dot(e) / e.dot(e);
			return this.copy(e).scale(t);
		}
	});
	i.ZERO = new i(), i.RIGHT = new i(1, 0), i.LEFT = new i(-1, 0), i.UP = new i(0, -1), i.DOWN = new i(0, 1), i.ONE = new i(1, 1), t.exports = i;
})), Qt = /* @__PURE__ */ e(((e, t) => {
	var n = c(), r = qt(), i = Yt(), a = Wt(), o = Xt(), s = K();
	t.exports = new n({
		initialize: function(e, t, n, r) {
			e === void 0 && (e = 0), t === void 0 && (t = 0), n === void 0 && (n = 0), r === void 0 && (r = 0), this.type = a.LINE, this.x1 = e, this.y1 = t, this.x2 = n, this.y2 = r;
		},
		getPoint: function(e, t) {
			return r(this, e, t);
		},
		getPoints: function(e, t, n) {
			return i(this, e, t, n);
		},
		getRandomPoint: function(e) {
			return o(this, e);
		},
		setTo: function(e, t, n, r) {
			return e === void 0 && (e = 0), t === void 0 && (t = 0), n === void 0 && (n = 0), r === void 0 && (r = 0), this.x1 = e, this.y1 = t, this.x2 = n, this.y2 = r, this;
		},
		setFromObjects: function(e, t) {
			return this.x1 = e.x, this.y1 = e.y, this.x2 = t.x, this.y2 = t.y, this;
		},
		getPointA: function(e) {
			return e === void 0 && (e = new s()), e.set(this.x1, this.y1), e;
		},
		getPointB: function(e) {
			return e === void 0 && (e = new s()), e.set(this.x2, this.y2), e;
		},
		left: {
			get: function() {
				return Math.min(this.x1, this.x2);
			},
			set: function(e) {
				this.x1 <= this.x2 ? this.x1 = e : this.x2 = e;
			}
		},
		right: {
			get: function() {
				return Math.max(this.x1, this.x2);
			},
			set: function(e) {
				this.x1 > this.x2 ? this.x1 = e : this.x2 = e;
			}
		},
		top: {
			get: function() {
				return Math.min(this.y1, this.y2);
			},
			set: function(e) {
				this.y1 <= this.y2 ? this.y1 = e : this.y2 = e;
			}
		},
		bottom: {
			get: function() {
				return Math.max(this.y1, this.y2);
			},
			set: function(e) {
				this.y1 > this.y2 ? this.y1 = e : this.y2 = e;
			}
		}
	});
})), $t = /* @__PURE__ */ e(((e, t) => {
	var n = G();
	t.exports = function(e, t) {
		return t === void 0 && (t = new n()), t.x = e.x + Math.random() * e.width, t.y = e.y + Math.random() * e.height, t;
	};
})), en = /* @__PURE__ */ e(((e, t) => {
	var n = c(), r = Ht(), i = Gt(), a = Kt(), o = Wt(), s = Qt(), l = $t();
	t.exports = new n({
		initialize: function(e, t, n, r) {
			e === void 0 && (e = 0), t === void 0 && (t = 0), n === void 0 && (n = 0), r === void 0 && (r = 0), this.type = o.RECTANGLE, this.x = e, this.y = t, this.width = n, this.height = r;
		},
		contains: function(e, t) {
			return r(this, e, t);
		},
		getPoint: function(e, t) {
			return i(this, e, t);
		},
		getPoints: function(e, t, n) {
			return a(this, e, t, n);
		},
		getRandomPoint: function(e) {
			return l(this, e);
		},
		setTo: function(e, t, n, r) {
			return this.x = e, this.y = t, this.width = n, this.height = r, this;
		},
		setEmpty: function() {
			return this.setTo(0, 0, 0, 0);
		},
		setPosition: function(e, t) {
			return t === void 0 && (t = e), this.x = e, this.y = t, this;
		},
		setSize: function(e, t) {
			return t === void 0 && (t = e), this.width = e, this.height = t, this;
		},
		isEmpty: function() {
			return this.width <= 0 || this.height <= 0;
		},
		getLineA: function(e) {
			return e === void 0 && (e = new s()), e.setTo(this.x, this.y, this.right, this.y), e;
		},
		getLineB: function(e) {
			return e === void 0 && (e = new s()), e.setTo(this.right, this.y, this.right, this.bottom), e;
		},
		getLineC: function(e) {
			return e === void 0 && (e = new s()), e.setTo(this.right, this.bottom, this.x, this.bottom), e;
		},
		getLineD: function(e) {
			return e === void 0 && (e = new s()), e.setTo(this.x, this.bottom, this.x, this.y), e;
		},
		left: {
			get: function() {
				return this.x;
			},
			set: function(e) {
				this.width = e >= this.right ? 0 : this.right - e, this.x = e;
			}
		},
		right: {
			get: function() {
				return this.x + this.width;
			},
			set: function(e) {
				this.width = e <= this.x ? 0 : e - this.x;
			}
		},
		top: {
			get: function() {
				return this.y;
			},
			set: function(e) {
				this.height = e >= this.bottom ? 0 : this.bottom - e, this.y = e;
			}
		},
		bottom: {
			get: function() {
				return this.y + this.height;
			},
			set: function(e) {
				this.height = e <= this.y ? 0 : e - this.y;
			}
		},
		centerX: {
			get: function() {
				return this.x + this.width / 2;
			},
			set: function(e) {
				this.x = e - this.width / 2;
			}
		},
		centerY: {
			get: function() {
				return this.y + this.height / 2;
			},
			set: function(e) {
				this.y = e - this.height / 2;
			}
		}
	});
})), tn = /* @__PURE__ */ e(((e, t) => {
	t.exports = function(e, t, n, r) {
		var i = Math.cos(r), a = Math.sin(r), o = e.x - t, s = e.y - n;
		return e.x = o * i - s * a + t, e.y = o * a + s * i + n, e;
	};
})), nn = /* @__PURE__ */ e(((e, t) => {
	var n = en(), r = tn(), i = K();
	t.exports = {
		prepareBoundsOutput: function(e, t) {
			return t === void 0 && (t = !1), this.rotation !== 0 && r(e, this.x, this.y, this.rotation), t && this.parentContainer && this.parentContainer.getBoundsTransformMatrix().transformPoint(e.x, e.y, e), e;
		},
		getCenter: function(e, t) {
			return e === void 0 && (e = new i()), e.x = this.x - this.displayWidth * this.originX + this.displayWidth / 2, e.y = this.y - this.displayHeight * this.originY + this.displayHeight / 2, this.prepareBoundsOutput(e, t);
		},
		getTopLeft: function(e, t) {
			return e ||= new i(), e.x = this.x - this.displayWidth * this.originX, e.y = this.y - this.displayHeight * this.originY, this.prepareBoundsOutput(e, t);
		},
		getTopCenter: function(e, t) {
			return e ||= new i(), e.x = this.x - this.displayWidth * this.originX + this.displayWidth / 2, e.y = this.y - this.displayHeight * this.originY, this.prepareBoundsOutput(e, t);
		},
		getTopRight: function(e, t) {
			return e ||= new i(), e.x = this.x - this.displayWidth * this.originX + this.displayWidth, e.y = this.y - this.displayHeight * this.originY, this.prepareBoundsOutput(e, t);
		},
		getLeftCenter: function(e, t) {
			return e ||= new i(), e.x = this.x - this.displayWidth * this.originX, e.y = this.y - this.displayHeight * this.originY + this.displayHeight / 2, this.prepareBoundsOutput(e, t);
		},
		getRightCenter: function(e, t) {
			return e ||= new i(), e.x = this.x - this.displayWidth * this.originX + this.displayWidth, e.y = this.y - this.displayHeight * this.originY + this.displayHeight / 2, this.prepareBoundsOutput(e, t);
		},
		getBottomLeft: function(e, t) {
			return e ||= new i(), e.x = this.x - this.displayWidth * this.originX, e.y = this.y - this.displayHeight * this.originY + this.displayHeight, this.prepareBoundsOutput(e, t);
		},
		getBottomCenter: function(e, t) {
			return e ||= new i(), e.x = this.x - this.displayWidth * this.originX + this.displayWidth / 2, e.y = this.y - this.displayHeight * this.originY + this.displayHeight, this.prepareBoundsOutput(e, t);
		},
		getBottomRight: function(e, t) {
			return e ||= new i(), e.x = this.x - this.displayWidth * this.originX + this.displayWidth, e.y = this.y - this.displayHeight * this.originY + this.displayHeight, this.prepareBoundsOutput(e, t);
		},
		getBounds: function(e) {
			e === void 0 && (e = new n());
			var t, r, i, a, o, s, c, l;
			if (this.parentContainer) {
				var u = this.parentContainer.getBoundsTransformMatrix();
				this.getTopLeft(e), u.transformPoint(e.x, e.y, e), t = e.x, r = e.y, this.getTopRight(e), u.transformPoint(e.x, e.y, e), i = e.x, a = e.y, this.getBottomLeft(e), u.transformPoint(e.x, e.y, e), o = e.x, s = e.y, this.getBottomRight(e), u.transformPoint(e.x, e.y, e), c = e.x, l = e.y;
			} else this.getTopLeft(e), t = e.x, r = e.y, this.getTopRight(e), i = e.x, a = e.y, this.getBottomLeft(e), o = e.x, s = e.y, this.getBottomRight(e), c = e.x, l = e.y;
			return e.x = Math.min(t, i, o, c), e.y = Math.min(r, a, s, l), e.width = Math.max(t, i, o, c) - e.x, e.height = Math.max(r, a, s, l) - e.y, e;
		}
	};
})), q = /* @__PURE__ */ e(((e, t) => {
	var n = {}, r = {}, i = {};
	i.register = function(e, t, r, i) {
		i === void 0 && (i = !1), n[e] = {
			plugin: t,
			mapping: r,
			custom: i
		};
	}, i.registerCustom = function(e, t, n, i) {
		r[e] = {
			plugin: t,
			mapping: n,
			data: i
		};
	}, i.hasCore = function(e) {
		return n.hasOwnProperty(e);
	}, i.hasCustom = function(e) {
		return r.hasOwnProperty(e);
	}, i.getCore = function(e) {
		return n[e];
	}, i.getCustom = function(e) {
		return r[e];
	}, i.getCustomClass = function(e) {
		return r.hasOwnProperty(e) ? r[e].plugin : null;
	}, i.remove = function(e) {
		n.hasOwnProperty(e) && delete n[e];
	}, i.removeCustom = function(e) {
		r.hasOwnProperty(e) && delete r[e];
	}, i.destroyCorePlugins = function() {
		for (var e in n) n.hasOwnProperty(e) && delete n[e];
	}, i.destroyCustomPlugins = function() {
		for (var e in r) r.hasOwnProperty(e) && delete r[e];
	}, t.exports = i;
})), rn = /* @__PURE__ */ e(((e, t) => {
	t.exports = "addedtoscene";
})), an = /* @__PURE__ */ e(((e, t) => {
	t.exports = "boot";
})), on = /* @__PURE__ */ e(((e, t) => {
	t.exports = "create";
})), sn = /* @__PURE__ */ e(((e, t) => {
	t.exports = "destroy";
})), cn = /* @__PURE__ */ e(((e, t) => {
	t.exports = "pause";
})), ln = /* @__PURE__ */ e(((e, t) => {
	t.exports = "postupdate";
})), un = /* @__PURE__ */ e(((e, t) => {
	t.exports = "prerender";
})), dn = /* @__PURE__ */ e(((e, t) => {
	t.exports = "preupdate";
})), fn = /* @__PURE__ */ e(((e, t) => {
	t.exports = "ready";
})), pn = /* @__PURE__ */ e(((e, t) => {
	t.exports = "removedfromscene";
})), mn = /* @__PURE__ */ e(((e, t) => {
	t.exports = "render";
})), hn = /* @__PURE__ */ e(((e, t) => {
	t.exports = "resume";
})), gn = /* @__PURE__ */ e(((e, t) => {
	t.exports = "shutdown";
})), _n = /* @__PURE__ */ e(((e, t) => {
	t.exports = "sleep";
})), vn = /* @__PURE__ */ e(((e, t) => {
	t.exports = "start";
})), yn = /* @__PURE__ */ e(((e, t) => {
	t.exports = "transitioncomplete";
})), bn = /* @__PURE__ */ e(((e, t) => {
	t.exports = "transitioninit";
})), xn = /* @__PURE__ */ e(((e, t) => {
	t.exports = "transitionout";
})), Sn = /* @__PURE__ */ e(((e, t) => {
	t.exports = "transitionstart";
})), Cn = /* @__PURE__ */ e(((e, t) => {
	t.exports = "transitionwake";
})), wn = /* @__PURE__ */ e(((e, t) => {
	t.exports = "update";
})), Tn = /* @__PURE__ */ e(((e, t) => {
	t.exports = "wake";
})), J = /* @__PURE__ */ e(((e, t) => {
	t.exports = {
		ADDED_TO_SCENE: rn(),
		BOOT: an(),
		CREATE: on(),
		DESTROY: sn(),
		PAUSE: cn(),
		POST_UPDATE: ln(),
		PRE_RENDER: un(),
		PRE_UPDATE: dn(),
		READY: fn(),
		REMOVED_FROM_SCENE: pn(),
		RENDER: mn(),
		RESUME: hn(),
		SHUTDOWN: gn(),
		SLEEP: _n(),
		START: vn(),
		TRANSITION_COMPLETE: yn(),
		TRANSITION_INIT: bn(),
		TRANSITION_OUT: xn(),
		TRANSITION_START: Sn(),
		TRANSITION_WAKE: Cn(),
		UPDATE: wn(),
		WAKE: Tn()
	};
})), Y = /* @__PURE__ */ e(((e, t) => {
	var n = c(), r = q(), i = J(), a = new n({
		initialize: function(e) {
			this.scene = e, this.systems = e.sys, this.events = e.sys.events, this.displayList, this.updateList, this.events.once(i.BOOT, this.boot, this), this.events.on(i.START, this.start, this);
		},
		boot: function() {
			this.displayList = this.systems.displayList, this.updateList = this.systems.updateList, this.events.once(i.DESTROY, this.destroy, this);
		},
		start: function() {
			this.events.once(i.SHUTDOWN, this.shutdown, this);
		},
		existing: function(e) {
			return (e.renderCanvas || e.renderWebGL) && this.displayList.add(e), e.preUpdate && this.updateList.add(e), e;
		},
		shutdown: function() {
			this.events.off(i.SHUTDOWN, this.shutdown, this);
		},
		destroy: function() {
			this.shutdown(), this.events.off(i.START, this.start, this), this.scene = null, this.systems = null, this.events = null, this.displayList = null, this.updateList = null;
		}
	});
	a.register = function(e, t) {
		a.prototype.hasOwnProperty(e) || (a.prototype[e] = t);
	}, a.remove = function(e) {
		a.prototype.hasOwnProperty(e) && delete a.prototype[e];
	}, r.register("GameObjectFactory", a, "add"), t.exports = a;
})), En = /* @__PURE__ */ e(((e, t) => {
	var n = c(), r = Y(), i = new n({
		initialize: function(e, t, n, r, i, a) {
			t ||= e.sys.make.image({
				x: n,
				y: r,
				key: i,
				frame: a,
				add: !1
			}), this.bitmapMask = t, this.invertAlpha = !1, this.isStencil = !1;
		},
		setBitmap: function(e) {
			this.bitmapMask = e;
		},
		preRenderWebGL: function(e, t, n) {
			e.pipelines.BITMAPMASK_PIPELINE.beginMask(this, t, n);
		},
		postRenderWebGL: function(e, t, n) {
			e.pipelines.BITMAPMASK_PIPELINE.endMask(this, t, n);
		},
		preRenderCanvas: function() {},
		postRenderCanvas: function() {},
		destroy: function() {
			this.bitmapMask = null;
		}
	});
	r.register("bitmapMask", function(e, t, n, r, a) {
		return new i(this.scene, e, t, n, r, a);
	}), t.exports = i;
})), Dn = /* @__PURE__ */ e(((e, t) => {
	t.exports = new (c())({
		initialize: function(e, t) {
			this.geometryMask = t, this.invertAlpha = !1, this.isStencil = !0, this.level = 0;
		},
		setShape: function(e) {
			return this.geometryMask = e, this;
		},
		setInvertAlpha: function(e) {
			return e === void 0 && (e = !0), this.invertAlpha = e, this;
		},
		preRenderWebGL: function(e, t, n) {
			var r = e.gl;
			e.flush(), e.maskStack.length === 0 && (r.enable(r.STENCIL_TEST), r.clear(r.STENCIL_BUFFER_BIT), e.maskCount = 0), e.currentCameraMask.mask !== this && (e.currentMask.mask = this), e.maskStack.push({
				mask: this,
				camera: n
			}), this.applyStencil(e, n, !0), e.maskCount++;
		},
		applyStencil: function(e, t, n) {
			var r = e.gl, i = this.geometryMask, a = e.maskCount, o = 255;
			r.colorMask(!1, !1, !1, !1), n ? (r.stencilFunc(r.EQUAL, a, o), r.stencilOp(r.KEEP, r.KEEP, r.INCR), a++) : (r.stencilFunc(r.EQUAL, a + 1, o), r.stencilOp(r.KEEP, r.KEEP, r.DECR)), this.level = a, i.renderWebGL(e, i, t), e.flush(), r.colorMask(!0, !0, !0, !0), r.stencilOp(r.KEEP, r.KEEP, r.KEEP), this.invertAlpha ? r.stencilFunc(r.NOTEQUAL, a, o) : r.stencilFunc(r.EQUAL, a, o);
		},
		postRenderWebGL: function(e) {
			var t = e.gl;
			e.maskStack.pop(), e.maskCount--, e.flush();
			var n = e.currentMask;
			if (e.maskStack.length === 0) n.mask = null, t.disable(t.STENCIL_TEST);
			else {
				var r = e.maskStack[e.maskStack.length - 1];
				r.mask.applyStencil(e, r.camera, !1), e.currentCameraMask.mask === r.mask ? n.mask = null : (n.mask = r.mask, n.camera = r.camera);
			}
		},
		preRenderCanvas: function(e, t, n) {
			var r = this.geometryMask;
			e.currentContext.save(), r.renderCanvas(e, r, n, null, null, !0), e.currentContext.clip();
		},
		postRenderCanvas: function(e) {
			e.currentContext.restore();
		},
		destroy: function() {
			this.geometryMask = null;
		}
	});
})), On = /* @__PURE__ */ e(((e, t) => {
	var n = En(), r = Dn();
	t.exports = {
		mask: null,
		setMask: function(e) {
			return this.mask = e, this;
		},
		clearMask: function(e) {
			return e === void 0 && (e = !1), e && this.mask && this.mask.destroy(), this.mask = null, this;
		},
		createBitmapMask: function(e, t, r, i, a) {
			return e === void 0 && (this.texture || this.shader || this.geom) && (e = this), new n(this.scene, e, t, r, i, a);
		},
		createGeometryMask: function(e) {
			return e === void 0 && (this.type === "Graphics" || this.geom) && (e = this), new r(this.scene, e);
		}
	};
})), kn = /* @__PURE__ */ e(((e, t) => {
	t.exports = {
		_originComponent: !0,
		originX: .5,
		originY: .5,
		_displayOriginX: 0,
		_displayOriginY: 0,
		displayOriginX: {
			get: function() {
				return this._displayOriginX;
			},
			set: function(e) {
				this._displayOriginX = e, this.originX = e / this.width;
			}
		},
		displayOriginY: {
			get: function() {
				return this._displayOriginY;
			},
			set: function(e) {
				this._displayOriginY = e, this.originY = e / this.height;
			}
		},
		setOrigin: function(e, t) {
			return e === void 0 && (e = .5), t === void 0 && (t = e), this.originX = e, this.originY = t, this.updateDisplayOrigin();
		},
		setOriginFromFrame: function() {
			return !this.frame || !this.frame.customPivot ? this.setOrigin() : (this.originX = this.frame.pivotX, this.originY = this.frame.pivotY, this.updateDisplayOrigin());
		},
		setDisplayOrigin: function(e, t) {
			return e === void 0 && (e = 0), t === void 0 && (t = e), this.displayOriginX = e, this.displayOriginY = t, this;
		},
		updateDisplayOrigin: function() {
			return this._displayOriginX = this.originX * this.width, this._displayOriginY = this.originY * this.height, this;
		}
	};
})), An = /* @__PURE__ */ e(((e, t) => {
	var n = H();
	t.exports = function(e) {
		return e * n.DEG_TO_RAD;
	};
})), jn = /* @__PURE__ */ e(((e, t) => {
	t.exports = function(e, t, n) {
		return e && e.hasOwnProperty(t) ? e[t] : n;
	};
})), Mn = /* @__PURE__ */ e(((e, t) => {
	t.exports = {
		CREATED: 0,
		DELAY: 2,
		PENDING_RENDER: 4,
		PLAYING_FORWARD: 5,
		PLAYING_BACKWARD: 6,
		HOLD_DELAY: 7,
		REPEAT_DELAY: 8,
		COMPLETE: 9,
		PENDING: 20,
		ACTIVE: 21,
		LOOP_DELAY: 22,
		COMPLETE_DELAY: 23,
		START_DELAY: 24,
		PENDING_REMOVE: 25,
		REMOVED: 26,
		FINISHED: 27,
		DESTROYED: 28,
		MAX: 999999999999
	};
})), Nn = /* @__PURE__ */ e(((e, t) => {
	var n = An(), r = jn(), i = C(), a = Mn(), o = K();
	t.exports = {
		path: null,
		rotateToPath: !1,
		pathRotationOffset: 0,
		pathOffset: null,
		pathVector: null,
		pathDelta: null,
		pathTween: null,
		pathConfig: null,
		_prevDirection: a.PLAYING_FORWARD,
		setPath: function(e, t) {
			t === void 0 && (t = this.pathConfig);
			var n = this.pathTween;
			return n && n.isPlaying() && n.stop(), this.path = e, t && this.startFollow(t), this;
		},
		setRotateToPath: function(e, t) {
			return t === void 0 && (t = 0), this.rotateToPath = e, this.pathRotationOffset = t, this;
		},
		isFollowing: function() {
			var e = this.pathTween;
			return e && e.isPlaying();
		},
		startFollow: function(e, t) {
			e === void 0 && (e = {}), t === void 0 && (t = 0);
			var s = this.pathTween;
			s && s.isPlaying() && s.stop(), typeof e == "number" && (e = { duration: e }), e.from = i(e, "from", 0), e.to = i(e, "to", 1);
			var c = r(e, "positionOnPath", !1);
			this.rotateToPath = r(e, "rotateToPath", !1), this.pathRotationOffset = i(e, "rotationOffset", 0);
			var l = i(e, "startAt", t);
			if (l && (e.onStart = function(e) {
				var t = e.data[0];
				t.progress = l, t.elapsed = t.duration * l;
				var n = t.ease(t.progress);
				t.current = t.start + (t.end - t.start) * n, t.setTargetValue();
			}), this.pathOffset ||= new o(this.x, this.y), this.pathVector ||= new o(), this.pathDelta ||= new o(), this.pathDelta.reset(), e.persist = !0, this.pathTween = this.scene.sys.tweens.addCounter(e), this.path.getStartPoint(this.pathOffset), c && (this.x = this.pathOffset.x, this.y = this.pathOffset.y), this.pathOffset.x = this.x - this.pathOffset.x, this.pathOffset.y = this.y - this.pathOffset.y, this._prevDirection = a.PLAYING_FORWARD, this.rotateToPath) {
				var u = this.path.getPoint(.1);
				this.rotation = Math.atan2(u.y - this.y, u.x - this.x) + n(this.pathRotationOffset);
			}
			return this.pathConfig = e, this;
		},
		pauseFollow: function() {
			var e = this.pathTween;
			return e && e.isPlaying() && e.pause(), this;
		},
		resumeFollow: function() {
			var e = this.pathTween;
			return e && e.isPaused() && e.resume(), this;
		},
		stopFollow: function() {
			var e = this.pathTween;
			return e && e.isPlaying() && e.stop(), this;
		},
		pathUpdate: function() {
			var e = this.pathTween;
			if (e && e.data) {
				var t = e.data[0], r = this.pathDelta, i = this.pathVector;
				if (r.copy(i).negate(), t.state === a.COMPLETE) {
					this.path.getPoint(t.end, i), r.add(i), i.add(this.pathOffset), this.setPosition(i.x, i.y);
					return;
				}
				if (t.state !== a.PLAYING_FORWARD && t.state !== a.PLAYING_BACKWARD) return;
				this.path.getPoint(e.getValue(), i), r.add(i), i.add(this.pathOffset);
				var o = this.x, s = this.y;
				this.setPosition(i.x, i.y);
				var c = this.x - o, l = this.y - s;
				if (c === 0 && l === 0) return;
				if (t.state !== this._prevDirection) {
					this._prevDirection = t.state;
					return;
				}
				this.rotateToPath && (this.rotation = Math.atan2(l, c) + n(this.pathRotationOffset));
			}
		}
	};
})), Pn = /* @__PURE__ */ e(((e, t) => {
	var n = function(e) {
		var t, r, i;
		if (typeof e != "object" || !e) return e;
		for (i in t = Array.isArray(e) ? [] : {}, e) r = e[i], t[i] = n(r);
		return t;
	};
	t.exports = n;
})), Fn = /* @__PURE__ */ e(((e, t) => {
	var n = Pn();
	t.exports = {
		defaultPipeline: null,
		pipeline: null,
		pipelineData: null,
		initPipeline: function(e) {
			this.pipelineData = {};
			var t = this.scene.sys.renderer;
			if (!t) return !1;
			var n = t.pipelines;
			if (n) {
				e === void 0 && (e = n.default);
				var r = n.get(e);
				if (r) return this.defaultPipeline = r, this.pipeline = r, !0;
			}
			return !1;
		},
		setPipeline: function(e, t, r) {
			var i = this.scene.sys.renderer;
			if (!i) return this;
			var a = i.pipelines;
			if (a) {
				var o = a.get(e);
				o && (this.pipeline = o), t && (this.pipelineData = r ? n(t) : t);
			}
			return this;
		},
		setPipelineData: function(e, t) {
			var n = this.pipelineData;
			return t === void 0 ? delete n[e] : n[e] = t, this;
		},
		resetPipeline: function(e) {
			return e === void 0 && (e = !1), this.pipeline = this.defaultPipeline, e && (this.pipelineData = {}), this.pipeline !== null;
		},
		getPipelineName: function() {
			return this.pipeline === null ? null : this.pipeline.name;
		}
	};
})), In = /* @__PURE__ */ e(((e, t) => {
	var n = Pn(), r = Vt(), i = tt();
	t.exports = {
		hasPostPipeline: !1,
		postPipelines: null,
		postPipelineData: null,
		preFX: null,
		postFX: null,
		initPostPipeline: function(e) {
			this.postPipelines = [], this.postPipelineData = {}, this.postFX = new r(this, !0), e && (this.preFX = new r(this, !1));
		},
		setPostPipeline: function(e, t, r) {
			var i = this.scene.sys.renderer;
			if (!i) return this;
			var a = i.pipelines;
			if (a) {
				Array.isArray(e) || (e = [e]);
				for (var o = 0; o < e.length; o++) {
					var s = a.getPostPipeline(e[o], this, t);
					s && this.postPipelines.push(s);
				}
				t && (this.postPipelineData = r ? n(t) : t);
			}
			return this.hasPostPipeline = this.postPipelines.length > 0, this;
		},
		setPostPipelineData: function(e, t) {
			var n = this.postPipelineData;
			return t === void 0 ? delete n[e] : n[e] = t, this;
		},
		getPostPipeline: function(e) {
			for (var t = typeof e == "string", n = this.postPipelines, r = [], i = 0; i < n.length; i++) {
				var a = n[i];
				(t && a.name === e || !t && a instanceof e) && r.push(a);
			}
			return r.length === 1 ? r[0] : r;
		},
		resetPostPipeline: function(e) {
			e === void 0 && (e = !1);
			for (var t = this.postPipelines, n = 0; n < t.length; n++) t[n].destroy();
			this.postPipelines = [], this.hasPostPipeline = !1, e && (this.postPipelineData = {});
		},
		removePostPipeline: function(e) {
			for (var t = typeof e == "string", n = this.postPipelines, r = n.length - 1; r >= 0; r--) {
				var a = n[r];
				(t && a.name === e || !t && a === e) && (a.destroy(), i(n, r));
			}
			return this.hasPostPipeline = this.postPipelines.length > 0, this;
		},
		clearFX: function() {
			return this.preFX && this.preFX.clear(), this.postFX && this.postFX.clear(), this;
		}
	};
})), Ln = /* @__PURE__ */ e(((e, t) => {
	t.exports = {
		scrollFactorX: 1,
		scrollFactorY: 1,
		setScrollFactor: function(e, t) {
			return t === void 0 && (t = e), this.scrollFactorX = e, this.scrollFactorY = t, this;
		}
	};
})), Rn = /* @__PURE__ */ e(((e, t) => {
	t.exports = {
		_sizeComponent: !0,
		width: 0,
		height: 0,
		displayWidth: {
			get: function() {
				return Math.abs(this.scaleX * this.frame.realWidth);
			},
			set: function(e) {
				this.scaleX = e / this.frame.realWidth;
			}
		},
		displayHeight: {
			get: function() {
				return Math.abs(this.scaleY * this.frame.realHeight);
			},
			set: function(e) {
				this.scaleY = e / this.frame.realHeight;
			}
		},
		setSizeToFrame: function(e) {
			e ||= this.frame, this.width = e.realWidth, this.height = e.realHeight;
			var t = this.input;
			return t && !t.customHitArea && (t.hitArea.width = this.width, t.hitArea.height = this.height), this;
		},
		setSize: function(e, t) {
			return this.width = e, this.height = t, this;
		},
		setDisplaySize: function(e, t) {
			return this.displayWidth = e, this.displayHeight = t, this;
		}
	};
})), zn = /* @__PURE__ */ e(((e, t) => {
	var n = c(), r = s(), i = o(), a = new n({
		initialize: function(e, t, n, r, i, a, o) {
			this.texture = e, this.name = t, this.source = e.source[n], this.sourceIndex = n, this.cutX, this.cutY, this.cutWidth, this.cutHeight, this.x = 0, this.y = 0, this.width, this.height, this.halfWidth, this.halfHeight, this.centerX, this.centerY, this.pivotX = 0, this.pivotY = 0, this.customPivot = !1, this.rotated = !1, this.autoRound = -1, this.customData = {}, this.u0 = 0, this.v0 = 0, this.u1 = 0, this.v1 = 0, this.data = {
				cut: {
					x: 0,
					y: 0,
					w: 0,
					h: 0,
					r: 0,
					b: 0
				},
				trim: !1,
				sourceSize: {
					w: 0,
					h: 0
				},
				spriteSourceSize: {
					x: 0,
					y: 0,
					w: 0,
					h: 0,
					r: 0,
					b: 0
				},
				radius: 0,
				drawImage: {
					x: 0,
					y: 0,
					width: 0,
					height: 0
				},
				is3Slice: !1,
				scale9: !1,
				scale9Borders: {
					x: 0,
					y: 0,
					w: 0,
					h: 0
				}
			}, this.setSize(a, o, r, i);
		},
		setCutPosition: function(e, t) {
			return e === void 0 && (e = 0), t === void 0 && (t = 0), this.cutX = e, this.cutY = t, this.updateUVs();
		},
		setCutSize: function(e, t) {
			return this.cutWidth = e, this.cutHeight = t, this.updateUVs();
		},
		setSize: function(e, t, n, r) {
			n === void 0 && (n = 0), r === void 0 && (r = 0), this.setCutPosition(n, r), this.setCutSize(e, t), this.width = e, this.height = t, this.halfWidth = Math.floor(e * .5), this.halfHeight = Math.floor(t * .5), this.centerX = Math.floor(e / 2), this.centerY = Math.floor(t / 2);
			var i = this.data, a = i.cut;
			a.x = n, a.y = r, a.w = e, a.h = t, a.r = n + e, a.b = r + t, i.sourceSize.w = e, i.sourceSize.h = t, i.spriteSourceSize.w = e, i.spriteSourceSize.h = t, i.radius = .5 * Math.sqrt(e * e + t * t);
			var o = i.drawImage;
			return o.x = n, o.y = r, o.width = e, o.height = t, this.updateUVs();
		},
		setTrim: function(e, t, n, r, i, a) {
			var o = this.data, s = o.spriteSourceSize;
			return o.trim = !0, o.sourceSize.w = e, o.sourceSize.h = t, s.x = n, s.y = r, s.w = i, s.h = a, s.r = n + i, s.b = r + a, this.x = n, this.y = r, this.width = i, this.height = a, this.halfWidth = i * .5, this.halfHeight = a * .5, this.centerX = Math.floor(i / 2), this.centerY = Math.floor(a / 2), this.updateUVs();
		},
		setScale9: function(e, t, n, r) {
			var i = this.data;
			return i.scale9 = !0, i.is3Slice = t === 0 && r === this.height, i.scale9Borders.x = e, i.scale9Borders.y = t, i.scale9Borders.w = n, i.scale9Borders.h = r, this;
		},
		setCropUVs: function(e, t, n, i, a, o, s) {
			var c = this.cutX, l = this.cutY, u = this.cutWidth, d = this.cutHeight, f = this.realWidth, p = this.realHeight;
			t = r(t, 0, f), n = r(n, 0, p), i = r(i, 0, f - t), a = r(a, 0, p - n);
			var m = c + t, h = l + n, g = i, _ = a, v = this.data;
			if (v.trim) {
				var y = v.spriteSourceSize;
				i = r(i, 0, y.x + u - t), a = r(a, 0, y.y + d - n);
				var b = t + i, x = n + a;
				if (y.r < t || y.b < n || y.x > b || y.y > x) m = 0, h = 0, g = 0, _ = 0;
				else {
					var S = Math.max(y.x, t), C = Math.max(y.y, n), w = Math.min(y.r, b) - S, T = Math.min(y.b, x) - C;
					g = w, _ = T, m = o ? c + (u - (S - y.x) - w) : c + (S - y.x), h = s ? l + (d - (C - y.y) - T) : l + (C - y.y), t = S, n = C, i = w, a = T;
				}
			} else o && (m = c + (u - t - i)), s && (h = l + (d - n - a));
			var E = this.source.width, D = this.source.height;
			return e.u0 = Math.max(0, m / E), e.v0 = Math.max(0, h / D), e.u1 = Math.min(1, (m + g) / E), e.v1 = Math.min(1, (h + _) / D), e.x = t, e.y = n, e.cx = m, e.cy = h, e.cw = g, e.ch = _, e.width = i, e.height = a, e.flipX = o, e.flipY = s, e;
		},
		updateCropUVs: function(e, t, n) {
			return this.setCropUVs(e, e.x, e.y, e.width, e.height, t, n);
		},
		setUVs: function(e, t, n, r, i, a) {
			var o = this.data.drawImage;
			return o.width = e, o.height = t, this.u0 = n, this.v0 = r, this.u1 = i, this.v1 = a, this;
		},
		updateUVs: function() {
			var e = this.cutX, t = this.cutY, n = this.cutWidth, r = this.cutHeight, i = this.data.drawImage;
			i.width = n, i.height = r;
			var a = this.source.width, o = this.source.height;
			return this.u0 = e / a, this.v0 = t / o, this.u1 = (e + n) / a, this.v1 = (t + r) / o, this;
		},
		updateUVsInverted: function() {
			var e = this.source.width, t = this.source.height;
			return this.u0 = (this.cutX + this.cutHeight) / e, this.v0 = this.cutY / t, this.u1 = this.cutX / e, this.v1 = (this.cutY + this.cutWidth) / t, this;
		},
		clone: function() {
			var e = new a(this.texture, this.name, this.sourceIndex);
			return e.cutX = this.cutX, e.cutY = this.cutY, e.cutWidth = this.cutWidth, e.cutHeight = this.cutHeight, e.x = this.x, e.y = this.y, e.width = this.width, e.height = this.height, e.halfWidth = this.halfWidth, e.halfHeight = this.halfHeight, e.centerX = this.centerX, e.centerY = this.centerY, e.rotated = this.rotated, e.data = i(!0, e.data, this.data), e.updateUVs(), e;
		},
		destroy: function() {
			this.texture = null, this.source = null, this.customData = null, this.data = null;
		},
		glTexture: { get: function() {
			return this.source.glTexture;
		} },
		realWidth: { get: function() {
			return this.data.sourceSize.w;
		} },
		realHeight: { get: function() {
			return this.data.sourceSize.h;
		} },
		radius: { get: function() {
			return this.data.radius;
		} },
		trimmed: { get: function() {
			return this.data.trim;
		} },
		scale9: { get: function() {
			return this.data.scale9;
		} },
		is3Slice: { get: function() {
			return this.data.is3Slice;
		} },
		canvasData: { get: function() {
			return this.data.drawImage;
		} }
	});
	t.exports = a;
})), Bn = /* @__PURE__ */ e(((e, t) => {
	var n = zn(), r = 8;
	t.exports = {
		texture: null,
		frame: null,
		isCropped: !1,
		setTexture: function(e, t, n, r) {
			return this.texture = this.scene.sys.textures.get(e), this.setFrame(t, n, r);
		},
		setFrame: function(e, t, i) {
			return t === void 0 && (t = !0), i === void 0 && (i = !0), e instanceof n ? (this.texture = this.scene.sys.textures.get(e.texture.key), this.frame = e) : this.frame = this.texture.get(e), !this.frame.cutWidth || !this.frame.cutHeight ? this.renderFlags &= ~r : this.renderFlags |= r, this._sizeComponent && t && this.setSizeToFrame(), this._originComponent && i && (this.frame.customPivot ? this.setOrigin(this.frame.pivotX, this.frame.pivotY) : this.updateDisplayOrigin()), this;
		}
	};
})), Vn = /* @__PURE__ */ e(((e, t) => {
	var n = zn(), r = 8;
	t.exports = {
		texture: null,
		frame: null,
		isCropped: !1,
		setCrop: function(e, t, n, r) {
			if (e === void 0) this.isCropped = !1;
			else if (this.frame) {
				if (typeof e == "number") this.frame.setCropUVs(this._crop, e, t, n, r, this.flipX, this.flipY);
				else {
					var i = e;
					this.frame.setCropUVs(this._crop, i.x, i.y, i.width, i.height, this.flipX, this.flipY);
				}
				this.isCropped = !0;
			}
			return this;
		},
		setTexture: function(e, t) {
			return this.texture = this.scene.sys.textures.get(e), this.setFrame(t);
		},
		setFrame: function(e, t, i) {
			return t === void 0 && (t = !0), i === void 0 && (i = !0), e instanceof n ? (this.texture = this.scene.sys.textures.get(e.texture.key), this.frame = e) : this.frame = this.texture.get(e), !this.frame.cutWidth || !this.frame.cutHeight ? this.renderFlags &= ~r : this.renderFlags |= r, this._sizeComponent && t && this.setSizeToFrame(), this._originComponent && i && (this.frame.customPivot ? this.setOrigin(this.frame.pivotX, this.frame.pivotY) : this.updateDisplayOrigin()), this.isCropped && this.frame.updateCropUVs(this._crop, this.flipX, this.flipY), this;
		},
		resetCropObject: function() {
			return {
				u0: 0,
				v0: 0,
				u1: 0,
				v1: 0,
				width: 0,
				height: 0,
				x: 0,
				y: 0,
				flipX: !1,
				flipY: !1,
				cx: 0,
				cy: 0,
				cw: 0,
				ch: 0
			};
		}
	};
})), Hn = /* @__PURE__ */ e(((e, t) => {
	t.exports = {
		tintTopLeft: 16777215,
		tintTopRight: 16777215,
		tintBottomLeft: 16777215,
		tintBottomRight: 16777215,
		tintFill: !1,
		clearTint: function() {
			return this.setTint(16777215), this;
		},
		setTint: function(e, t, n, r) {
			return e === void 0 && (e = 16777215), t === void 0 && (t = e, n = e, r = e), this.tintTopLeft = e, this.tintTopRight = t, this.tintBottomLeft = n, this.tintBottomRight = r, this.tintFill = !1, this;
		},
		setTintFill: function(e, t, n, r) {
			return this.setTint(e, t, n, r), this.tintFill = !0, this;
		},
		tint: {
			get: function() {
				return this.tintTopLeft;
			},
			set: function(e) {
				this.setTint(e, e, e, e);
			}
		},
		isTinted: { get: function() {
			var e = 16777215;
			return this.tintFill || this.tintTopLeft !== e || this.tintTopRight !== e || this.tintBottomLeft !== e || this.tintBottomRight !== e;
		} }
	};
})), Un = /* @__PURE__ */ e(((e, t) => {
	t.exports = function(e) {
		var t = {
			name: e.name,
			type: e.type,
			x: e.x,
			y: e.y,
			depth: e.depth,
			scale: {
				x: e.scaleX,
				y: e.scaleY
			},
			origin: {
				x: e.originX,
				y: e.originY
			},
			flipX: e.flipX,
			flipY: e.flipY,
			rotation: e.rotation,
			alpha: e.alpha,
			visible: e.visible,
			blendMode: e.blendMode,
			textureKey: "",
			frameKey: "",
			data: {}
		};
		return e.texture && (t.textureKey = e.texture.key, t.frameKey = e.frame.name), t;
	};
})), Wn = /* @__PURE__ */ e(((e, t) => {
	var n = c(), r = H(), i = K();
	t.exports = new n({
		initialize: function(e, t, n, r, i, a) {
			e === void 0 && (e = 1), t === void 0 && (t = 0), n === void 0 && (n = 0), r === void 0 && (r = 1), i === void 0 && (i = 0), a === void 0 && (a = 0), this.matrix = new Float32Array([
				e,
				t,
				n,
				r,
				i,
				a,
				0,
				0,
				1
			]), this.decomposedMatrix = {
				translateX: 0,
				translateY: 0,
				scaleX: 1,
				scaleY: 1,
				rotation: 0
			}, this.quad = /* @__PURE__ */ new Float32Array(8);
		},
		a: {
			get: function() {
				return this.matrix[0];
			},
			set: function(e) {
				this.matrix[0] = e;
			}
		},
		b: {
			get: function() {
				return this.matrix[1];
			},
			set: function(e) {
				this.matrix[1] = e;
			}
		},
		c: {
			get: function() {
				return this.matrix[2];
			},
			set: function(e) {
				this.matrix[2] = e;
			}
		},
		d: {
			get: function() {
				return this.matrix[3];
			},
			set: function(e) {
				this.matrix[3] = e;
			}
		},
		e: {
			get: function() {
				return this.matrix[4];
			},
			set: function(e) {
				this.matrix[4] = e;
			}
		},
		f: {
			get: function() {
				return this.matrix[5];
			},
			set: function(e) {
				this.matrix[5] = e;
			}
		},
		tx: {
			get: function() {
				return this.matrix[4];
			},
			set: function(e) {
				this.matrix[4] = e;
			}
		},
		ty: {
			get: function() {
				return this.matrix[5];
			},
			set: function(e) {
				this.matrix[5] = e;
			}
		},
		rotation: { get: function() {
			return Math.acos(this.a / this.scaleX) * (Math.atan(-this.c / this.a) < 0 ? -1 : 1);
		} },
		rotationNormalized: { get: function() {
			var e = this.matrix, t = e[0], n = e[1], i = e[2], a = e[3];
			return t || n ? n > 0 ? Math.acos(t / this.scaleX) : -Math.acos(t / this.scaleX) : i || a ? r.TAU - (a > 0 ? Math.acos(-i / this.scaleY) : -Math.acos(i / this.scaleY)) : 0;
		} },
		scaleX: { get: function() {
			return Math.sqrt(this.a * this.a + this.b * this.b);
		} },
		scaleY: { get: function() {
			return Math.sqrt(this.c * this.c + this.d * this.d);
		} },
		loadIdentity: function() {
			var e = this.matrix;
			return e[0] = 1, e[1] = 0, e[2] = 0, e[3] = 1, e[4] = 0, e[5] = 0, this;
		},
		translate: function(e, t) {
			var n = this.matrix;
			return n[4] = n[0] * e + n[2] * t + n[4], n[5] = n[1] * e + n[3] * t + n[5], this;
		},
		scale: function(e, t) {
			var n = this.matrix;
			return n[0] *= e, n[1] *= e, n[2] *= t, n[3] *= t, this;
		},
		rotate: function(e) {
			var t = Math.sin(e), n = Math.cos(e), r = this.matrix, i = r[0], a = r[1], o = r[2], s = r[3];
			return r[0] = i * n + o * t, r[1] = a * n + s * t, r[2] = i * -t + o * n, r[3] = a * -t + s * n, this;
		},
		multiply: function(e, t) {
			var n = this.matrix, r = e.matrix, i = n[0], a = n[1], o = n[2], s = n[3], c = n[4], l = n[5], u = r[0], d = r[1], f = r[2], p = r[3], m = r[4], h = r[5], g = t === void 0 ? n : t.matrix;
			return g[0] = u * i + d * o, g[1] = u * a + d * s, g[2] = f * i + p * o, g[3] = f * a + p * s, g[4] = m * i + h * o + c, g[5] = m * a + h * s + l, g;
		},
		multiplyWithOffset: function(e, t, n) {
			var r = this.matrix, i = e.matrix, a = r[0], o = r[1], s = r[2], c = r[3], l = r[4], u = r[5], d = t * a + n * s + l, f = t * o + n * c + u, p = i[0], m = i[1], h = i[2], g = i[3], _ = i[4], v = i[5];
			return r[0] = p * a + m * s, r[1] = p * o + m * c, r[2] = h * a + g * s, r[3] = h * o + g * c, r[4] = _ * a + v * s + d, r[5] = _ * o + v * c + f, this;
		},
		transform: function(e, t, n, r, i, a) {
			var o = this.matrix, s = o[0], c = o[1], l = o[2], u = o[3], d = o[4], f = o[5];
			return o[0] = e * s + t * l, o[1] = e * c + t * u, o[2] = n * s + r * l, o[3] = n * c + r * u, o[4] = i * s + a * l + d, o[5] = i * c + a * u + f, this;
		},
		transformPoint: function(e, t, n) {
			n === void 0 && (n = {
				x: 0,
				y: 0
			});
			var r = this.matrix, i = r[0], a = r[1], o = r[2], s = r[3], c = r[4], l = r[5];
			return n.x = e * i + t * o + c, n.y = e * a + t * s + l, n;
		},
		invert: function() {
			var e = this.matrix, t = e[0], n = e[1], r = e[2], i = e[3], a = e[4], o = e[5], s = t * i - n * r;
			return e[0] = i / s, e[1] = -n / s, e[2] = -r / s, e[3] = t / s, e[4] = (r * o - i * a) / s, e[5] = -(t * o - n * a) / s, this;
		},
		copyFrom: function(e) {
			var t = this.matrix;
			return t[0] = e.a, t[1] = e.b, t[2] = e.c, t[3] = e.d, t[4] = e.e, t[5] = e.f, this;
		},
		copyFromArray: function(e) {
			var t = this.matrix;
			return t[0] = e[0], t[1] = e[1], t[2] = e[2], t[3] = e[3], t[4] = e[4], t[5] = e[5], this;
		},
		copyToContext: function(e) {
			var t = this.matrix;
			return e.transform(t[0], t[1], t[2], t[3], t[4], t[5]), e;
		},
		setToContext: function(e) {
			return e.setTransform(this.a, this.b, this.c, this.d, this.e, this.f), e;
		},
		copyToArray: function(e) {
			var t = this.matrix;
			return e === void 0 ? e = [
				t[0],
				t[1],
				t[2],
				t[3],
				t[4],
				t[5]
			] : (e[0] = t[0], e[1] = t[1], e[2] = t[2], e[3] = t[3], e[4] = t[4], e[5] = t[5]), e;
		},
		setTransform: function(e, t, n, r, i, a) {
			var o = this.matrix;
			return o[0] = e, o[1] = t, o[2] = n, o[3] = r, o[4] = i, o[5] = a, this;
		},
		decomposeMatrix: function() {
			var e = this.decomposedMatrix, t = this.matrix, n = t[0], r = t[1], i = t[2], a = t[3], o = n * a - r * i;
			if (e.translateX = t[4], e.translateY = t[5], n || r) {
				var s = Math.sqrt(n * n + r * r);
				e.rotation = r > 0 ? Math.acos(n / s) : -Math.acos(n / s), e.scaleX = s, e.scaleY = o / s;
			} else if (i || a) {
				var c = Math.sqrt(i * i + a * a);
				e.rotation = Math.PI * .5 - (a > 0 ? Math.acos(-i / c) : -Math.acos(i / c)), e.scaleX = o / c, e.scaleY = c;
			} else e.rotation = 0, e.scaleX = 0, e.scaleY = 0;
			return e;
		},
		applyITRS: function(e, t, n, r, i) {
			var a = this.matrix, o = Math.sin(n), s = Math.cos(n);
			return a[4] = e, a[5] = t, a[0] = s * r, a[1] = o * r, a[2] = -o * i, a[3] = s * i, this;
		},
		applyInverse: function(e, t, n) {
			n === void 0 && (n = new i());
			var r = this.matrix, a = r[0], o = r[1], s = r[2], c = r[3], l = r[4], u = r[5], d = 1 / (a * c + s * -o);
			return n.x = c * d * e + -s * d * t + (u * s - l * c) * d, n.y = a * d * t + -o * d * e + (-u * a + l * o) * d, n;
		},
		setQuad: function(e, t, n, r, i, a) {
			i === void 0 && (i = !1), a === void 0 && (a = this.quad);
			var o = this.matrix, s = o[0], c = o[1], l = o[2], u = o[3], d = o[4], f = o[5], p = e * s + t * l + d, m = e * c + t * u + f, h = e * s + r * l + d, g = e * c + r * u + f, _ = n * s + r * l + d, v = n * c + r * u + f, y = n * s + t * l + d, b = n * c + t * u + f;
			if (i) {
				var x = Math.floor(p + .5), S = Math.floor(m + .5), C = x - p, w = S - m;
				a[0] = x, a[1] = S, a[2] = h + C, a[3] = g + w, a[4] = _ + C, a[5] = v + w, a[6] = y + C, a[7] = b + w;
			} else a[0] = p, a[1] = m, a[2] = h, a[3] = g, a[4] = _, a[5] = v, a[6] = y, a[7] = b;
			return a;
		},
		getX: function(e, t) {
			return e * this.a + t * this.c + this.e;
		},
		getY: function(e, t) {
			return e * this.b + t * this.d + this.f;
		},
		getXRound: function(e, t, n) {
			var r = this.getX(e, t);
			return n && (r = Math.floor(r + .5)), r;
		},
		getYRound: function(e, t, n) {
			var r = this.getY(e, t);
			return n && (r = Math.floor(r + .5)), r;
		},
		getCSSMatrix: function() {
			var e = this.matrix;
			return "matrix(" + e[0] + "," + e[1] + "," + e[2] + "," + e[3] + "," + e[4] + "," + e[5] + ")";
		},
		destroy: function() {
			this.matrix = null, this.quad = null, this.decomposedMatrix = null;
		}
	});
})), Gn = /* @__PURE__ */ e(((e, t) => {
	var n = K();
	t.exports = function(e, t, r, i, a, o, s, c) {
		c === void 0 && (c = new n());
		var l = Math.sin(a), u = Math.cos(a), d = u * o, f = l * o, p = -l * s, m = u * s, h = 1 / (d * m + p * -f);
		return c.x = m * h * e + -p * h * t + (i * p - r * m) * h, c.y = d * h * t + -f * h * e + (-i * d + r * f) * h, c;
	};
})), Kn = /* @__PURE__ */ e(((e, t) => {
	t.exports = function(e, t, n) {
		var r = n - t;
		return t + ((e - t) % r + r) % r;
	};
})), qn = /* @__PURE__ */ e(((e, t) => {
	var n = Kn();
	t.exports = function(e) {
		return n(e, -Math.PI, Math.PI);
	};
})), Jn = /* @__PURE__ */ e(((e, t) => {
	var n = Kn();
	t.exports = function(e) {
		return n(e, -180, 180);
	};
})), Yn = /* @__PURE__ */ e(((e, t) => {
	var n = H(), r = Wn(), i = Gn(), a = qn(), o = Jn(), s = K(), c = 4;
	t.exports = {
		hasTransformComponent: !0,
		_scaleX: 1,
		_scaleY: 1,
		_rotation: 0,
		x: 0,
		y: 0,
		z: 0,
		w: 0,
		scale: {
			get: function() {
				return (this._scaleX + this._scaleY) / 2;
			},
			set: function(e) {
				this._scaleX = e, this._scaleY = e, e === 0 ? this.renderFlags &= ~c : this.renderFlags |= c;
			}
		},
		scaleX: {
			get: function() {
				return this._scaleX;
			},
			set: function(e) {
				this._scaleX = e, e === 0 ? this.renderFlags &= ~c : this._scaleY !== 0 && (this.renderFlags |= c);
			}
		},
		scaleY: {
			get: function() {
				return this._scaleY;
			},
			set: function(e) {
				this._scaleY = e, e === 0 ? this.renderFlags &= ~c : this._scaleX !== 0 && (this.renderFlags |= c);
			}
		},
		angle: {
			get: function() {
				return o(this._rotation * n.RAD_TO_DEG);
			},
			set: function(e) {
				this.rotation = o(e) * n.DEG_TO_RAD;
			}
		},
		rotation: {
			get: function() {
				return this._rotation;
			},
			set: function(e) {
				this._rotation = a(e);
			}
		},
		setPosition: function(e, t, n, r) {
			return e === void 0 && (e = 0), t === void 0 && (t = e), n === void 0 && (n = 0), r === void 0 && (r = 0), this.x = e, this.y = t, this.z = n, this.w = r, this;
		},
		copyPosition: function(e) {
			return e.x !== void 0 && (this.x = e.x), e.y !== void 0 && (this.y = e.y), e.z !== void 0 && (this.z = e.z), e.w !== void 0 && (this.w = e.w), this;
		},
		setRandomPosition: function(e, t, n, r) {
			return e === void 0 && (e = 0), t === void 0 && (t = 0), n === void 0 && (n = this.scene.sys.scale.width), r === void 0 && (r = this.scene.sys.scale.height), this.x = e + Math.random() * n, this.y = t + Math.random() * r, this;
		},
		setRotation: function(e) {
			return e === void 0 && (e = 0), this.rotation = e, this;
		},
		setAngle: function(e) {
			return e === void 0 && (e = 0), this.angle = e, this;
		},
		setScale: function(e, t) {
			return e === void 0 && (e = 1), t === void 0 && (t = e), this.scaleX = e, this.scaleY = t, this;
		},
		setX: function(e) {
			return e === void 0 && (e = 0), this.x = e, this;
		},
		setY: function(e) {
			return e === void 0 && (e = 0), this.y = e, this;
		},
		setZ: function(e) {
			return e === void 0 && (e = 0), this.z = e, this;
		},
		setW: function(e) {
			return e === void 0 && (e = 0), this.w = e, this;
		},
		getLocalTransformMatrix: function(e) {
			return e === void 0 && (e = new r()), e.applyITRS(this.x, this.y, this._rotation, this._scaleX, this._scaleY);
		},
		getWorldTransformMatrix: function(e, t) {
			e === void 0 && (e = new r());
			var n = this.parentContainer;
			if (!n) return this.getLocalTransformMatrix(e);
			var i = !1;
			for (t || (t = new r(), i = !0), e.applyITRS(this.x, this.y, this._rotation, this._scaleX, this._scaleY); n;) t.applyITRS(n.x, n.y, n._rotation, n._scaleX, n._scaleY), t.multiply(e, e), n = n.parentContainer;
			return i && t.destroy(), e;
		},
		getLocalPoint: function(e, t, n, r) {
			n ||= new s(), r ||= this.scene.sys.cameras.main;
			var a = r.scrollX, o = r.scrollY, c = e + a * this.scrollFactorX - a, l = t + o * this.scrollFactorY - o;
			return this.parentContainer ? this.getWorldTransformMatrix().applyInverse(c, l, n) : i(c, l, this.x, this.y, this.rotation, this.scaleX, this.scaleY, n), this._originComponent && (n.x += this._displayOriginX, n.y += this._displayOriginY), n;
		},
		getWorldPoint: function(e, t, n) {
			if (e === void 0 && (e = new s()), !this.parentContainer) return e.x = this.x, e.y = this.y, e;
			var r = this.getWorldTransformMatrix(t, n);
			return e.x = r.tx, e.y = r.ty, e;
		},
		getParentRotation: function() {
			for (var e = 0, t = this.parentContainer; t;) e += t.rotation, t = t.parentContainer;
			return e;
		}
	};
})), Xn = /* @__PURE__ */ e(((e, t) => {
	t.exports = {
		_visible: !0,
		visible: {
			get: function() {
				return this._visible;
			},
			set: function(e) {
				e ? (this._visible = !0, this.renderFlags |= 1) : (this._visible = !1, this.renderFlags &= -2);
			}
		},
		setVisible: function(e) {
			return this.visible = e, this;
		}
	};
})), Zn = /* @__PURE__ */ e(((e, t) => {
	t.exports = {
		Alpha: ge(),
		AlphaSingle: _e(),
		BlendMode: ve(),
		ComputedSize: ye(),
		Crop: be(),
		Depth: Ct(),
		Flip: wt(),
		FX: Vt(),
		GetBounds: nn(),
		Mask: On(),
		Origin: kn(),
		PathFollower: Nn(),
		Pipeline: Fn(),
		PostPipeline: In(),
		ScrollFactor: Ln(),
		Size: Rn(),
		Texture: Bn(),
		TextureCrop: Vn(),
		Tint: Hn(),
		ToJSON: Un(),
		Transform: Yn(),
		TransformMatrix: Wn(),
		Visible: Xn()
	};
})), Qn = /* @__PURE__ */ e(((e, t) => {
	t.exports = "cameradestroy";
})), $n = /* @__PURE__ */ e(((e, t) => {
	t.exports = "camerafadeincomplete";
})), er = /* @__PURE__ */ e(((e, t) => {
	t.exports = "camerafadeinstart";
})), tr = /* @__PURE__ */ e(((e, t) => {
	t.exports = "camerafadeoutcomplete";
})), nr = /* @__PURE__ */ e(((e, t) => {
	t.exports = "camerafadeoutstart";
})), rr = /* @__PURE__ */ e(((e, t) => {
	t.exports = "cameraflashcomplete";
})), ir = /* @__PURE__ */ e(((e, t) => {
	t.exports = "cameraflashstart";
})), ar = /* @__PURE__ */ e(((e, t) => {
	t.exports = "followupdate";
})), or = /* @__PURE__ */ e(((e, t) => {
	t.exports = "camerapancomplete";
})), sr = /* @__PURE__ */ e(((e, t) => {
	t.exports = "camerapanstart";
})), cr = /* @__PURE__ */ e(((e, t) => {
	t.exports = "postrender";
})), lr = /* @__PURE__ */ e(((e, t) => {
	t.exports = "prerender";
})), ur = /* @__PURE__ */ e(((e, t) => {
	t.exports = "camerarotatecomplete";
})), dr = /* @__PURE__ */ e(((e, t) => {
	t.exports = "camerarotatestart";
})), fr = /* @__PURE__ */ e(((e, t) => {
	t.exports = "camerashakecomplete";
})), pr = /* @__PURE__ */ e(((e, t) => {
	t.exports = "camerashakestart";
})), mr = /* @__PURE__ */ e(((e, t) => {
	t.exports = "camerazoomcomplete";
})), hr = /* @__PURE__ */ e(((e, t) => {
	t.exports = "camerazoomstart";
})), gr = /* @__PURE__ */ e(((e, t) => {
	t.exports = {
		DESTROY: Qn(),
		FADE_IN_COMPLETE: $n(),
		FADE_IN_START: er(),
		FADE_OUT_COMPLETE: tr(),
		FADE_OUT_START: nr(),
		FLASH_COMPLETE: rr(),
		FLASH_START: ir(),
		FOLLOW_UPDATE: ar(),
		PAN_COMPLETE: or(),
		PAN_START: sr(),
		POST_RENDER: cr(),
		PRE_RENDER: lr(),
		ROTATE_COMPLETE: ur(),
		ROTATE_START: dr(),
		SHAKE_COMPLETE: fr(),
		SHAKE_START: pr(),
		ZOOM_COMPLETE: mr(),
		ZOOM_START: hr()
	};
})), _r = /* @__PURE__ */ e(((e, t) => {
	t.exports = function(e, t, n) {
		return e << 16 | t << 8 | n;
	};
})), vr = /* @__PURE__ */ e(((e, t) => {
	t.exports = function(e, t, n, r) {
		return r << 24 | e << 16 | t << 8 | n;
	};
})), yr = /* @__PURE__ */ e(((e, t) => {
	var n = _r();
	function r(e, t, n, r) {
		var i = (e + t * 6) % 6, a = Math.min(i, 4 - i, 1);
		return Math.round(255 * (r - r * n * Math.max(0, a)));
	}
	t.exports = function(e, t, i, a) {
		t === void 0 && (t = 1), i === void 0 && (i = 1);
		var o = r(5, e, t, i), s = r(3, e, t, i), c = r(1, e, t, i);
		return a ? a.setTo ? a.setTo(o, s, c, a.alpha, !0) : (a.r = o, a.g = s, a.b = c, a.color = n(o, s, c), a) : {
			r: o,
			g: s,
			b: c,
			color: n(o, s, c)
		};
	};
})), br = /* @__PURE__ */ e(((e, t) => {
	t.exports = function(e, t, n, r) {
		r === void 0 && (r = {
			h: 0,
			s: 0,
			v: 0
		}), e /= 255, t /= 255, n /= 255;
		var i = Math.min(e, t, n), a = Math.max(e, t, n), o = a - i, s = 0, c = a === 0 ? 0 : o / a, l = a;
		return a !== i && (a === e ? s = (t - n) / o + (t < n ? 6 : 0) : a === t ? s = (n - e) / o + 2 : a === n && (s = (e - t) / o + 4), s /= 6), r.hasOwnProperty("_h") ? (r._h = s, r._s = c, r._v = l) : (r.h = s, r.s = c, r.v = l), r;
	};
})), xr = /* @__PURE__ */ e(((e, t) => {
	var n = c(), r = _r(), i = vr(), a = yr(), o = br(), s = new n({
		initialize: function(e, t, n, r) {
			e === void 0 && (e = 0), t === void 0 && (t = 0), n === void 0 && (n = 0), r === void 0 && (r = 255), this.r = 0, this.g = 0, this.b = 0, this.a = 255, this._h = 0, this._s = 0, this._v = 0, this._locked = !1, this.gl = [
				0,
				0,
				0,
				1
			], this._color = 0, this._color32 = 0, this._rgba = "", this.setTo(e, t, n, r);
		},
		transparent: function() {
			return this._locked = !0, this.red = 0, this.green = 0, this.blue = 0, this.alpha = 0, this._locked = !1, this.update(!0);
		},
		setTo: function(e, t, n, r, i) {
			return r === void 0 && (r = 255), i === void 0 && (i = !0), this._locked = !0, this.red = e, this.green = t, this.blue = n, this.alpha = r, this._locked = !1, this.update(i);
		},
		setGLTo: function(e, t, n, r) {
			return r === void 0 && (r = 1), this._locked = !0, this.redGL = e, this.greenGL = t, this.blueGL = n, this.alphaGL = r, this._locked = !1, this.update(!0);
		},
		setFromRGB: function(e) {
			return this._locked = !0, this.red = e.r, this.green = e.g, this.blue = e.b, e.hasOwnProperty("a") && (this.alpha = e.a), this._locked = !1, this.update(!0);
		},
		setFromHSV: function(e, t, n) {
			return a(e, t, n, this);
		},
		update: function(e) {
			if (e === void 0 && (e = !1), this._locked) return this;
			var t = this.r, n = this.g, a = this.b, s = this.a;
			return this._color = r(t, n, a), this._color32 = i(t, n, a, s), this._rgba = "rgba(" + t + "," + n + "," + a + "," + s / 255 + ")", e && o(t, n, a, this), this;
		},
		updateHSV: function() {
			var e = this.r, t = this.g, n = this.b;
			return o(e, t, n, this), this;
		},
		clone: function() {
			return new s(this.r, this.g, this.b, this.a);
		},
		gray: function(e) {
			return this.setTo(e, e, e);
		},
		random: function(e, t) {
			e === void 0 && (e = 0), t === void 0 && (t = 255);
			var n = Math.floor(e + Math.random() * (t - e)), r = Math.floor(e + Math.random() * (t - e)), i = Math.floor(e + Math.random() * (t - e));
			return this.setTo(n, r, i);
		},
		randomGray: function(e, t) {
			e === void 0 && (e = 0), t === void 0 && (t = 255);
			var n = Math.floor(e + Math.random() * (t - e));
			return this.setTo(n, n, n);
		},
		saturate: function(e) {
			return this.s += e / 100, this;
		},
		desaturate: function(e) {
			return this.s -= e / 100, this;
		},
		lighten: function(e) {
			return this.v += e / 100, this;
		},
		darken: function(e) {
			return this.v -= e / 100, this;
		},
		brighten: function(e) {
			var t = this.r, n = this.g, r = this.b;
			return t = Math.max(0, Math.min(255, t - Math.round(255 * -(e / 100)))), n = Math.max(0, Math.min(255, n - Math.round(255 * -(e / 100)))), r = Math.max(0, Math.min(255, r - Math.round(255 * -(e / 100)))), this.setTo(t, n, r);
		},
		color: { get: function() {
			return this._color;
		} },
		color32: { get: function() {
			return this._color32;
		} },
		rgba: { get: function() {
			return this._rgba;
		} },
		redGL: {
			get: function() {
				return this.gl[0];
			},
			set: function(e) {
				this.gl[0] = Math.min(Math.abs(e), 1), this.r = Math.floor(this.gl[0] * 255), this.update(!0);
			}
		},
		greenGL: {
			get: function() {
				return this.gl[1];
			},
			set: function(e) {
				this.gl[1] = Math.min(Math.abs(e), 1), this.g = Math.floor(this.gl[1] * 255), this.update(!0);
			}
		},
		blueGL: {
			get: function() {
				return this.gl[2];
			},
			set: function(e) {
				this.gl[2] = Math.min(Math.abs(e), 1), this.b = Math.floor(this.gl[2] * 255), this.update(!0);
			}
		},
		alphaGL: {
			get: function() {
				return this.gl[3];
			},
			set: function(e) {
				this.gl[3] = Math.min(Math.abs(e), 1), this.a = Math.floor(this.gl[3] * 255), this.update();
			}
		},
		red: {
			get: function() {
				return this.r;
			},
			set: function(e) {
				e = Math.floor(Math.abs(e)), this.r = Math.min(e, 255), this.gl[0] = e / 255, this.update(!0);
			}
		},
		green: {
			get: function() {
				return this.g;
			},
			set: function(e) {
				e = Math.floor(Math.abs(e)), this.g = Math.min(e, 255), this.gl[1] = e / 255, this.update(!0);
			}
		},
		blue: {
			get: function() {
				return this.b;
			},
			set: function(e) {
				e = Math.floor(Math.abs(e)), this.b = Math.min(e, 255), this.gl[2] = e / 255, this.update(!0);
			}
		},
		alpha: {
			get: function() {
				return this.a;
			},
			set: function(e) {
				e = Math.floor(Math.abs(e)), this.a = Math.min(e, 255), this.gl[3] = e / 255, this.update();
			}
		},
		h: {
			get: function() {
				return this._h;
			},
			set: function(e) {
				this._h = e, a(e, this._s, this._v, this);
			}
		},
		s: {
			get: function() {
				return this._s;
			},
			set: function(e) {
				this._s = e, a(this._h, e, this._v, this);
			}
		},
		v: {
			get: function() {
				return this._v;
			},
			set: function(e) {
				this._v = e, a(this._h, this._s, e, this);
			}
		}
	});
	t.exports = s;
})), Sr = /* @__PURE__ */ e(((e, t) => {
	var n = xr();
	t.exports = function(e) {
		var t = new n();
		e = e.replace(/^(?:#|0x)?([a-f\d])([a-f\d])([a-f\d])$/i, function(e, t, n, r) {
			return t + t + n + n + r + r;
		});
		var r = /^(?:#|0x)?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(e);
		if (r) {
			var i = parseInt(r[1], 16), a = parseInt(r[2], 16), o = parseInt(r[3], 16);
			t.setTo(i, a, o);
		}
		return t;
	};
})), Cr = /* @__PURE__ */ e(((e, t) => {
	t.exports = function(e) {
		return e > 16777215 ? {
			a: e >>> 24,
			r: e >> 16 & 255,
			g: e >> 8 & 255,
			b: e & 255
		} : {
			a: 255,
			r: e >> 16 & 255,
			g: e >> 8 & 255,
			b: e & 255
		};
	};
})), wr = /* @__PURE__ */ e(((e, t) => {
	var n = xr(), r = Cr();
	t.exports = function(e) {
		var t = r(e);
		return new n(t.r, t.g, t.b, t.a);
	};
})), Tr = /* @__PURE__ */ e(((e, t) => {
	var n = xr();
	t.exports = function(e) {
		return new n(e.r, e.g, e.b, e.a);
	};
})), Er = /* @__PURE__ */ e(((e, t) => {
	var n = xr();
	t.exports = function(e) {
		var t = new n(), r = /^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*(?:,\s*(\d+(?:\.\d+)?))?\s*\)$/.exec(e.toLowerCase());
		if (r) {
			var i = parseInt(r[1], 10), a = parseInt(r[2], 10), o = parseInt(r[3], 10), s = r[4] === void 0 ? 1 : parseFloat(r[4]);
			t.setTo(i, a, o, s * 255);
		}
		return t;
	};
})), Dr = /* @__PURE__ */ e(((e, t) => {
	var n = Sr(), r = wr(), i = Tr(), a = Er();
	t.exports = function(e) {
		switch (typeof e) {
			case "string": return e.substr(0, 3).toLowerCase() === "rgb" ? a(e) : n(e);
			case "number": return r(e);
			case "object": return i(e);
		}
	};
})), Or = /* @__PURE__ */ e(((e, t) => {
	var n = c(), r = Zn(), i = An(), a = D(), o = gr(), s = en(), l = Wn(), u = Dr(), d = K();
	t.exports = new n({
		Extends: a,
		Mixins: [r.AlphaSingle, r.Visible],
		initialize: function(e, t, n, r) {
			e === void 0 && (e = 0), t === void 0 && (t = 0), n === void 0 && (n = 0), r === void 0 && (r = 0), a.call(this), this.scene, this.sceneManager, this.scaleManager, this.cameraManager, this.id = 0, this.name = "", this.roundPixels = !1, this.useBounds = !1, this.worldView = new s(), this.dirty = !0, this._x = e, this._y = t, this._width = n, this._height = r, this._bounds = new s(), this._scrollX = 0, this._scrollY = 0, this._zoomX = 1, this._zoomY = 1, this._rotation = 0, this.matrix = new l(), this.transparent = !0, this.backgroundColor = u("rgba(0,0,0,0)"), this.disableCull = !1, this.culledObjects = [], this.midPoint = new d(n / 2, r / 2), this.originX = .5, this.originY = .5, this._customViewport = !1, this.mask = null, this._maskCamera = null, this.renderList = [], this.isSceneCamera = !0, this.renderRoundPixels = !0;
		},
		addToRenderList: function(e) {
			this.renderList.push(e);
		},
		setOrigin: function(e, t) {
			return e === void 0 && (e = .5), t === void 0 && (t = e), this.originX = e, this.originY = t, this;
		},
		getScroll: function(e, t, n) {
			n === void 0 && (n = new d());
			var r = this.width * .5, i = this.height * .5;
			return n.x = e - r, n.y = t - i, this.useBounds && (n.x = this.clampX(n.x), n.y = this.clampY(n.y)), n;
		},
		centerOnX: function(e) {
			var t = this.width * .5;
			return this.midPoint.x = e, this.scrollX = e - t, this.useBounds && (this.scrollX = this.clampX(this.scrollX)), this;
		},
		centerOnY: function(e) {
			var t = this.height * .5;
			return this.midPoint.y = e, this.scrollY = e - t, this.useBounds && (this.scrollY = this.clampY(this.scrollY)), this;
		},
		centerOn: function(e, t) {
			return this.centerOnX(e), this.centerOnY(t), this;
		},
		centerToBounds: function() {
			if (this.useBounds) {
				var e = this._bounds, t = this.width * .5, n = this.height * .5;
				this.midPoint.set(e.centerX, e.centerY), this.scrollX = e.centerX - t, this.scrollY = e.centerY - n;
			}
			return this;
		},
		centerToSize: function() {
			return this.scrollX = this.width * .5, this.scrollY = this.height * .5, this;
		},
		cull: function(e) {
			if (this.disableCull) return e;
			var t = this.matrix.matrix, n = t[0], r = t[1], i = t[2], a = t[3], o = n * a - r * i;
			if (!o) return e;
			var s = t[4], c = t[5], l = this.scrollX, u = this.scrollY, d = this.width, f = this.height, p = this.y, m = p + f, h = this.x, g = h + d, _ = this.culledObjects, v = e.length;
			o = 1 / o, _.length = 0;
			for (var y = 0; y < v; ++y) {
				var b = e[y];
				if (!b.hasOwnProperty("width") || b.parentContainer) _.push(b);
				else {
					var x = b.width, S = b.height, C = b.x - l * b.scrollFactorX - x * b.originX, w = b.y - u * b.scrollFactorY - S * b.originY, T = C * n + w * i + s, E = C * r + w * a + c, D = (C + x) * n + (w + S) * i + s, O = (C + x) * r + (w + S) * a + c;
					D > h && T < g && O > p && E < m && _.push(b);
				}
			}
			return _;
		},
		getWorldPoint: function(e, t, n) {
			n === void 0 && (n = new d());
			var r = this.matrix.matrix, i = r[0], a = r[1], o = r[2], s = r[3], c = r[4], l = r[5], u = i * s - a * o;
			if (!u) return n.x = e, n.y = t, n;
			u = 1 / u;
			var f = s * u, p = -a * u, m = -o * u, h = i * u, g = (o * l - s * c) * u, _ = (a * c - i * l) * u, v = Math.cos(this.rotation), y = Math.sin(this.rotation), b = this.zoomX, x = this.zoomY, S = this.scrollX, C = this.scrollY, w = e + (S * v - C * y) * b, T = t + (S * y + C * v) * x;
			return n.x = w * f + T * m + g, n.y = w * p + T * h + _, n;
		},
		ignore: function(e) {
			var t = this.id;
			Array.isArray(e) || (e = [e]);
			for (var n = 0; n < e.length; n++) {
				var r = e[n];
				Array.isArray(r) ? this.ignore(r) : r.isParent ? this.ignore(r.getChildren()) : r.cameraFilter |= t;
			}
			return this;
		},
		clampX: function(e) {
			var t = this._bounds, n = this.displayWidth, r = t.x + (n - this.width) / 2, i = Math.max(r, r + t.width - n);
			return e < r ? e = r : e > i && (e = i), e;
		},
		clampY: function(e) {
			var t = this._bounds, n = this.displayHeight, r = t.y + (n - this.height) / 2, i = Math.max(r, r + t.height - n);
			return e < r ? e = r : e > i && (e = i), e;
		},
		removeBounds: function() {
			return this.useBounds = !1, this.dirty = !0, this._bounds.setEmpty(), this;
		},
		setAngle: function(e) {
			return e === void 0 && (e = 0), this.rotation = i(e), this;
		},
		setBackgroundColor: function(e) {
			return e === void 0 && (e = "rgba(0,0,0,0)"), this.backgroundColor = u(e), this.transparent = this.backgroundColor.alpha === 0, this;
		},
		setBounds: function(e, t, n, r, i) {
			return i === void 0 && (i = !1), this._bounds.setTo(e, t, n, r), this.dirty = !0, this.useBounds = !0, i ? this.centerToBounds() : (this.scrollX = this.clampX(this.scrollX), this.scrollY = this.clampY(this.scrollY)), this;
		},
		getBounds: function(e) {
			e === void 0 && (e = new s());
			var t = this._bounds;
			return e.setTo(t.x, t.y, t.width, t.height), e;
		},
		setName: function(e) {
			return e === void 0 && (e = ""), this.name = e, this;
		},
		setPosition: function(e, t) {
			return t === void 0 && (t = e), this.x = e, this.y = t, this;
		},
		setRotation: function(e) {
			return e === void 0 && (e = 0), this.rotation = e, this;
		},
		setRoundPixels: function(e) {
			return this.roundPixels = e, this;
		},
		setScene: function(e, t) {
			t === void 0 && (t = !0), this.scene && this._customViewport && this.sceneManager.customViewports--, this.scene = e, this.isSceneCamera = t;
			var n = e.sys;
			return this.sceneManager = n.game.scene, this.scaleManager = n.scale, this.cameraManager = n.cameras, this.updateSystem(), this;
		},
		setScroll: function(e, t) {
			return t === void 0 && (t = e), this.scrollX = e, this.scrollY = t, this;
		},
		setSize: function(e, t) {
			return t === void 0 && (t = e), this.width = e, this.height = t, this;
		},
		setViewport: function(e, t, n, r) {
			return this.x = e, this.y = t, this.width = n, this.height = r, this;
		},
		setZoom: function(e, t) {
			return e === void 0 && (e = 1), t === void 0 && (t = e), e === 0 && (e = .001), t === 0 && (t = .001), this.zoomX = e, this.zoomY = t, this;
		},
		setMask: function(e, t) {
			return t === void 0 && (t = !0), this.mask = e, this._maskCamera = t ? this.cameraManager.default : this, this;
		},
		clearMask: function(e) {
			return e === void 0 && (e = !1), e && this.mask && this.mask.destroy(), this.mask = null, this;
		},
		toJSON: function() {
			var e = {
				name: this.name,
				x: this.x,
				y: this.y,
				width: this.width,
				height: this.height,
				zoom: this.zoom,
				rotation: this.rotation,
				roundPixels: this.roundPixels,
				scrollX: this.scrollX,
				scrollY: this.scrollY,
				backgroundColor: this.backgroundColor.rgba
			};
			return this.useBounds && (e.bounds = {
				x: this._bounds.x,
				y: this._bounds.y,
				width: this._bounds.width,
				height: this._bounds.height
			}), e;
		},
		update: function() {},
		setIsSceneCamera: function(e) {
			return this.isSceneCamera = e, this;
		},
		updateSystem: function() {
			if (this.scaleManager && this.isSceneCamera) {
				var e = this._x !== 0 || this._y !== 0 || this.scaleManager.width !== this._width || this.scaleManager.height !== this._height, t = this.sceneManager;
				e && !this._customViewport ? t.customViewports++ : !e && this._customViewport && t.customViewports--, this.dirty = !0, this._customViewport = e;
			}
		},
		destroy: function() {
			this.emit(o.DESTROY, this), this.removeAllListeners(), this.matrix.destroy(), this.culledObjects = [], this._customViewport && this.sceneManager.customViewports--, this.renderList = [], this._bounds = null, this.scene = null, this.scaleManager = null, this.sceneManager = null, this.cameraManager = null;
		},
		x: {
			get: function() {
				return this._x;
			},
			set: function(e) {
				this._x = e, this.updateSystem();
			}
		},
		y: {
			get: function() {
				return this._y;
			},
			set: function(e) {
				this._y = e, this.updateSystem();
			}
		},
		width: {
			get: function() {
				return this._width;
			},
			set: function(e) {
				this._width = e, this.updateSystem();
			}
		},
		height: {
			get: function() {
				return this._height;
			},
			set: function(e) {
				this._height = e, this.updateSystem();
			}
		},
		scrollX: {
			get: function() {
				return this._scrollX;
			},
			set: function(e) {
				e !== this._scrollX && (this._scrollX = e, this.dirty = !0);
			}
		},
		scrollY: {
			get: function() {
				return this._scrollY;
			},
			set: function(e) {
				e !== this._scrollY && (this._scrollY = e, this.dirty = !0);
			}
		},
		zoom: {
			get: function() {
				return (this._zoomX + this._zoomY) / 2;
			},
			set: function(e) {
				this._zoomX = e, this._zoomY = e, this.dirty = !0;
			}
		},
		zoomX: {
			get: function() {
				return this._zoomX;
			},
			set: function(e) {
				this._zoomX = e, this.dirty = !0;
			}
		},
		zoomY: {
			get: function() {
				return this._zoomY;
			},
			set: function(e) {
				this._zoomY = e, this.dirty = !0;
			}
		},
		rotation: {
			get: function() {
				return this._rotation;
			},
			set: function(e) {
				this._rotation = e, this.dirty = !0;
			}
		},
		centerX: { get: function() {
			return this.x + .5 * this.width;
		} },
		centerY: { get: function() {
			return this.y + .5 * this.height;
		} },
		displayWidth: { get: function() {
			return this.width / this.zoomX;
		} },
		displayHeight: { get: function() {
			return this.height / this.zoomY;
		} }
	});
})), kr = /* @__PURE__ */ e(((e, t) => {
	t.exports = function(e, t, n) {
		return e.x = t - e.width / 2, e.y = n - e.height / 2, e;
	};
})), Ar = /* @__PURE__ */ e(((e, t) => {
	var n = s(), r = c(), i = gr();
	t.exports = new r({
		initialize: function(e) {
			this.camera = e, this.isRunning = !1, this.isComplete = !1, this.direction = !0, this.duration = 0, this.red = 0, this.green = 0, this.blue = 0, this.alpha = 0, this.progress = 0, this._elapsed = 0, this._onUpdate, this._onUpdateScope;
		},
		start: function(e, t, n, r, a, o, s, c) {
			if (e === void 0 && (e = !0), t === void 0 && (t = 1e3), n === void 0 && (n = 0), r === void 0 && (r = 0), a === void 0 && (a = 0), o === void 0 && (o = !1), s === void 0 && (s = null), c === void 0 && (c = this.camera.scene), !o && this.isRunning) return this.camera;
			this.isRunning = !0, this.isComplete = !1, this.duration = t, this.direction = e, this.progress = 0, this.red = n, this.green = r, this.blue = a, this.alpha = e ? Number.MIN_VALUE : 1, this._elapsed = 0, this._onUpdate = s, this._onUpdateScope = c;
			var l = e ? i.FADE_OUT_START : i.FADE_IN_START;
			return this.camera.emit(l, this.camera, this, t, n, r, a), this.camera;
		},
		update: function(e, t) {
			this.isRunning && (this._elapsed += t, this.progress = n(this._elapsed / this.duration, 0, 1), this._onUpdate && this._onUpdate.call(this._onUpdateScope, this.camera, this.progress), this._elapsed < this.duration ? this.alpha = this.direction ? this.progress : 1 - this.progress : (this.alpha = +!!this.direction, this.effectComplete()));
		},
		postRenderCanvas: function(e) {
			if (!this.isRunning && !this.isComplete) return !1;
			var t = this.camera;
			return e.fillStyle = "rgba(" + this.red + "," + this.green + "," + this.blue + "," + this.alpha + ")", e.fillRect(t.x, t.y, t.width, t.height), !0;
		},
		postRenderWebGL: function(e, t) {
			if (!this.isRunning && !this.isComplete) return !1;
			var n = this.camera, r = this.red / 255, i = this.green / 255, a = this.blue / 255;
			return e.drawFillRect(n.x, n.y, n.width, n.height, t(a, i, r, 1), this.alpha), !0;
		},
		effectComplete: function() {
			this._onUpdate = null, this._onUpdateScope = null, this.isRunning = !1, this.isComplete = !0;
			var e = this.direction ? i.FADE_OUT_COMPLETE : i.FADE_IN_COMPLETE;
			this.camera.emit(e, this.camera, this);
		},
		reset: function() {
			this.isRunning = !1, this.isComplete = !1, this._onUpdate = null, this._onUpdateScope = null;
		},
		destroy: function() {
			this.reset(), this.camera = null;
		}
	});
})), jr = /* @__PURE__ */ e(((e, t) => {
	var n = s(), r = c(), i = gr();
	t.exports = new r({
		initialize: function(e) {
			this.camera = e, this.isRunning = !1, this.duration = 0, this.red = 0, this.green = 0, this.blue = 0, this.alpha = 1, this.progress = 0, this._elapsed = 0, this._alpha, this._onUpdate, this._onUpdateScope;
		},
		start: function(e, t, n, r, a, o, s) {
			return e === void 0 && (e = 250), t === void 0 && (t = 255), n === void 0 && (n = 255), r === void 0 && (r = 255), a === void 0 && (a = !1), o === void 0 && (o = null), s === void 0 && (s = this.camera.scene), !a && this.isRunning || (this.isRunning = !0, this.duration = e, this.progress = 0, this.red = t, this.green = n, this.blue = r, this._alpha = this.alpha, this._elapsed = 0, this._onUpdate = o, this._onUpdateScope = s, this.camera.emit(i.FLASH_START, this.camera, this, e, t, n, r)), this.camera;
		},
		update: function(e, t) {
			this.isRunning && (this._elapsed += t, this.progress = n(this._elapsed / this.duration, 0, 1), this._onUpdate && this._onUpdate.call(this._onUpdateScope, this.camera, this.progress), this._elapsed < this.duration ? this.alpha = this._alpha * (1 - this.progress) : this.effectComplete());
		},
		postRenderCanvas: function(e) {
			if (!this.isRunning) return !1;
			var t = this.camera;
			return e.fillStyle = "rgba(" + this.red + "," + this.green + "," + this.blue + "," + this.alpha + ")", e.fillRect(t.x, t.y, t.width, t.height), !0;
		},
		postRenderWebGL: function(e, t) {
			if (!this.isRunning) return !1;
			var n = this.camera, r = this.red / 255, i = this.green / 255, a = this.blue / 255;
			return e.drawFillRect(n.x, n.y, n.width, n.height, t(a, i, r, 1), this.alpha), !0;
		},
		effectComplete: function() {
			this.alpha = this._alpha, this._onUpdate = null, this._onUpdateScope = null, this.isRunning = !1, this.camera.emit(i.FLASH_COMPLETE, this.camera, this);
		},
		reset: function() {
			this.isRunning = !1, this._onUpdate = null, this._onUpdateScope = null;
		},
		destroy: function() {
			this.reset(), this.camera = null;
		}
	});
})), Mr = /* @__PURE__ */ e(((e, t) => {
	t.exports = function(e, t) {
		return t === void 0 && (t = 1.70158), e * e * ((t + 1) * e - t);
	};
})), Nr = /* @__PURE__ */ e(((e, t) => {
	t.exports = function(e, t) {
		return t === void 0 && (t = 1.70158), --e * e * ((t + 1) * e + t) + 1;
	};
})), Pr = /* @__PURE__ */ e(((e, t) => {
	t.exports = function(e, t) {
		t === void 0 && (t = 1.70158);
		var n = t * 1.525;
		return (e *= 2) < 1 ? .5 * (e * e * ((n + 1) * e - n)) : .5 * ((e -= 2) * e * ((n + 1) * e + n) + 2);
	};
})), Fr = /* @__PURE__ */ e(((e, t) => {
	t.exports = {
		In: Mr(),
		Out: Nr(),
		InOut: Pr()
	};
})), Ir = /* @__PURE__ */ e(((e, t) => {
	t.exports = function(e) {
		return e = 1 - e, e < 1 / 2.75 ? 1 - 7.5625 * e * e : e < 2 / 2.75 ? 1 - (7.5625 * (e -= 1.5 / 2.75) * e + .75) : e < 2.5 / 2.75 ? 1 - (7.5625 * (e -= 2.25 / 2.75) * e + .9375) : 1 - (7.5625 * (e -= 2.625 / 2.75) * e + .984375);
	};
})), Lr = /* @__PURE__ */ e(((e, t) => {
	t.exports = function(e) {
		return e < 1 / 2.75 ? 7.5625 * e * e : e < 2 / 2.75 ? 7.5625 * (e -= 1.5 / 2.75) * e + .75 : e < 2.5 / 2.75 ? 7.5625 * (e -= 2.25 / 2.75) * e + .9375 : 7.5625 * (e -= 2.625 / 2.75) * e + .984375;
	};
})), Rr = /* @__PURE__ */ e(((e, t) => {
	t.exports = function(e) {
		var t = !1;
		return e < .5 ? (e = 1 - e * 2, t = !0) : e = e * 2 - 1, e = e < 1 / 2.75 ? 7.5625 * e * e : e < 2 / 2.75 ? 7.5625 * (e -= 1.5 / 2.75) * e + .75 : e < 2.5 / 2.75 ? 7.5625 * (e -= 2.25 / 2.75) * e + .9375 : 7.5625 * (e -= 2.625 / 2.75) * e + .984375, t ? (1 - e) * .5 : e * .5 + .5;
	};
})), zr = /* @__PURE__ */ e(((e, t) => {
	t.exports = {
		In: Ir(),
		Out: Lr(),
		InOut: Rr()
	};
})), Br = /* @__PURE__ */ e(((e, t) => {
	t.exports = function(e) {
		return 1 - Math.sqrt(1 - e * e);
	};
})), Vr = /* @__PURE__ */ e(((e, t) => {
	t.exports = function(e) {
		return Math.sqrt(1 - --e * e);
	};
})), Hr = /* @__PURE__ */ e(((e, t) => {
	t.exports = function(e) {
		return (e *= 2) < 1 ? -.5 * (Math.sqrt(1 - e * e) - 1) : .5 * (Math.sqrt(1 - (e -= 2) * e) + 1);
	};
})), Ur = /* @__PURE__ */ e(((e, t) => {
	t.exports = {
		In: Br(),
		Out: Vr(),
		InOut: Hr()
	};
})), Wr = /* @__PURE__ */ e(((e, t) => {
	t.exports = function(e) {
		return e * e * e;
	};
})), Gr = /* @__PURE__ */ e(((e, t) => {
	t.exports = function(e) {
		return --e * e * e + 1;
	};
})), Kr = /* @__PURE__ */ e(((e, t) => {
	t.exports = function(e) {
		return (e *= 2) < 1 ? .5 * e * e * e : .5 * ((e -= 2) * e * e + 2);
	};
})), qr = /* @__PURE__ */ e(((e, t) => {
	t.exports = {
		In: Wr(),
		Out: Gr(),
		InOut: Kr()
	};
})), Jr = /* @__PURE__ */ e(((e, t) => {
	t.exports = function(e, t, n) {
		if (t === void 0 && (t = .1), n === void 0 && (n = .1), e === 0) return 0;
		if (e === 1) return 1;
		var r = n / 4;
		return t < 1 ? t = 1 : r = n * Math.asin(1 / t) / (2 * Math.PI), -(t * 2 ** (10 * --e) * Math.sin((e - r) * (2 * Math.PI) / n));
	};
})), Yr = /* @__PURE__ */ e(((e, t) => {
	t.exports = function(e, t, n) {
		if (t === void 0 && (t = .1), n === void 0 && (n = .1), e === 0) return 0;
		if (e === 1) return 1;
		var r = n / 4;
		return t < 1 ? t = 1 : r = n * Math.asin(1 / t) / (2 * Math.PI), t * 2 ** (-10 * e) * Math.sin((e - r) * (2 * Math.PI) / n) + 1;
	};
})), Xr = /* @__PURE__ */ e(((e, t) => {
	t.exports = function(e, t, n) {
		if (t === void 0 && (t = .1), n === void 0 && (n = .1), e === 0) return 0;
		if (e === 1) return 1;
		var r = n / 4;
		return t < 1 ? t = 1 : r = n * Math.asin(1 / t) / (2 * Math.PI), (e *= 2) < 1 ? -.5 * (t * 2 ** (10 * --e) * Math.sin((e - r) * (2 * Math.PI) / n)) : t * 2 ** (-10 * --e) * Math.sin((e - r) * (2 * Math.PI) / n) * .5 + 1;
	};
})), Zr = /* @__PURE__ */ e(((e, t) => {
	t.exports = {
		In: Jr(),
		Out: Yr(),
		InOut: Xr()
	};
})), Qr = /* @__PURE__ */ e(((e, t) => {
	t.exports = function(e) {
		return 2 ** (10 * (e - 1)) - .001;
	};
})), $r = /* @__PURE__ */ e(((e, t) => {
	t.exports = function(e) {
		return 1 - 2 ** (-10 * e);
	};
})), ei = /* @__PURE__ */ e(((e, t) => {
	t.exports = function(e) {
		return (e *= 2) < 1 ? .5 * 2 ** (10 * (e - 1)) : .5 * (2 - 2 ** (-10 * (e - 1)));
	};
})), ti = /* @__PURE__ */ e(((e, t) => {
	t.exports = {
		In: Qr(),
		Out: $r(),
		InOut: ei()
	};
})), ni = /* @__PURE__ */ e(((e, t) => {
	t.exports = function(e) {
		return e;
	};
})), ri = /* @__PURE__ */ e(((e, t) => {
	t.exports = ni();
})), ii = /* @__PURE__ */ e(((e, t) => {
	t.exports = function(e) {
		return e * e;
	};
})), ai = /* @__PURE__ */ e(((e, t) => {
	t.exports = function(e) {
		return e * (2 - e);
	};
})), oi = /* @__PURE__ */ e(((e, t) => {
	t.exports = function(e) {
		return (e *= 2) < 1 ? .5 * e * e : -.5 * (--e * (e - 2) - 1);
	};
})), si = /* @__PURE__ */ e(((e, t) => {
	t.exports = {
		In: ii(),
		Out: ai(),
		InOut: oi()
	};
})), ci = /* @__PURE__ */ e(((e, t) => {
	t.exports = function(e) {
		return e * e * e * e;
	};
})), li = /* @__PURE__ */ e(((e, t) => {
	t.exports = function(e) {
		return 1 - --e * e * e * e;
	};
})), ui = /* @__PURE__ */ e(((e, t) => {
	t.exports = function(e) {
		return (e *= 2) < 1 ? .5 * e * e * e * e : -.5 * ((e -= 2) * e * e * e - 2);
	};
})), di = /* @__PURE__ */ e(((e, t) => {
	t.exports = {
		In: ci(),
		Out: li(),
		InOut: ui()
	};
})), fi = /* @__PURE__ */ e(((e, t) => {
	t.exports = function(e) {
		return e * e * e * e * e;
	};
})), pi = /* @__PURE__ */ e(((e, t) => {
	t.exports = function(e) {
		return --e * e * e * e * e + 1;
	};
})), mi = /* @__PURE__ */ e(((e, t) => {
	t.exports = function(e) {
		return (e *= 2) < 1 ? .5 * e * e * e * e * e : .5 * ((e -= 2) * e * e * e * e + 2);
	};
})), hi = /* @__PURE__ */ e(((e, t) => {
	t.exports = {
		In: fi(),
		Out: pi(),
		InOut: mi()
	};
})), gi = /* @__PURE__ */ e(((e, t) => {
	t.exports = function(e) {
		return e === 0 ? 0 : e === 1 ? 1 : 1 - Math.cos(e * Math.PI / 2);
	};
})), _i = /* @__PURE__ */ e(((e, t) => {
	t.exports = function(e) {
		return e === 0 ? 0 : e === 1 ? 1 : Math.sin(e * Math.PI / 2);
	};
})), vi = /* @__PURE__ */ e(((e, t) => {
	t.exports = function(e) {
		return e === 0 ? 0 : e === 1 ? 1 : .5 * (1 - Math.cos(Math.PI * e));
	};
})), yi = /* @__PURE__ */ e(((e, t) => {
	t.exports = {
		In: gi(),
		Out: _i(),
		InOut: vi()
	};
})), bi = /* @__PURE__ */ e(((e, t) => {
	t.exports = function(e, t) {
		return t === void 0 && (t = 1), e <= 0 ? 0 : e >= 1 ? 1 : ((t * e | 0) + 1) * (1 / t);
	};
})), xi = /* @__PURE__ */ e(((e, t) => {
	t.exports = bi();
})), Si = /* @__PURE__ */ e(((e, t) => {
	var n = Fr(), r = zr(), i = Ur(), a = qr(), o = Zr(), s = ti(), c = ri(), l = si(), u = di(), d = hi(), f = yi(), p = xi();
	t.exports = {
		Power0: c,
		Power1: l.Out,
		Power2: a.Out,
		Power3: u.Out,
		Power4: d.Out,
		Linear: c,
		Quad: l.Out,
		Cubic: a.Out,
		Quart: u.Out,
		Quint: d.Out,
		Sine: f.Out,
		Expo: s.Out,
		Circ: i.Out,
		Elastic: o.Out,
		Back: n.Out,
		Bounce: r.Out,
		Stepped: p,
		"Quad.easeIn": l.In,
		"Cubic.easeIn": a.In,
		"Quart.easeIn": u.In,
		"Quint.easeIn": d.In,
		"Sine.easeIn": f.In,
		"Expo.easeIn": s.In,
		"Circ.easeIn": i.In,
		"Elastic.easeIn": o.In,
		"Back.easeIn": n.In,
		"Bounce.easeIn": r.In,
		"Quad.easeOut": l.Out,
		"Cubic.easeOut": a.Out,
		"Quart.easeOut": u.Out,
		"Quint.easeOut": d.Out,
		"Sine.easeOut": f.Out,
		"Expo.easeOut": s.Out,
		"Circ.easeOut": i.Out,
		"Elastic.easeOut": o.Out,
		"Back.easeOut": n.Out,
		"Bounce.easeOut": r.Out,
		"Quad.easeInOut": l.InOut,
		"Cubic.easeInOut": a.InOut,
		"Quart.easeInOut": u.InOut,
		"Quint.easeInOut": d.InOut,
		"Sine.easeInOut": f.InOut,
		"Expo.easeInOut": s.InOut,
		"Circ.easeInOut": i.InOut,
		"Elastic.easeInOut": o.InOut,
		"Back.easeInOut": n.InOut,
		"Bounce.easeInOut": r.InOut
	};
})), Ci = /* @__PURE__ */ e(((e, t) => {
	var n = s(), r = c(), i = Si(), a = gr(), o = K();
	t.exports = new r({
		initialize: function(e) {
			this.camera = e, this.isRunning = !1, this.duration = 0, this.source = new o(), this.current = new o(), this.destination = new o(), this.ease, this.progress = 0, this._elapsed = 0, this._onUpdate, this._onUpdateScope;
		},
		start: function(e, t, n, r, o, s, c) {
			n === void 0 && (n = 1e3), r === void 0 && (r = i.Linear), o === void 0 && (o = !1), s === void 0 && (s = null), c === void 0 && (c = this.camera.scene);
			var l = this.camera;
			return !o && this.isRunning || (this.isRunning = !0, this.duration = n, this.progress = 0, this.source.set(l.scrollX, l.scrollY), this.destination.set(e, t), l.getScroll(e, t, this.current), typeof r == "string" && i.hasOwnProperty(r) ? this.ease = i[r] : typeof r == "function" && (this.ease = r), this._elapsed = 0, this._onUpdate = s, this._onUpdateScope = c, this.camera.emit(a.PAN_START, this.camera, this, n, e, t)), l;
		},
		update: function(e, t) {
			if (this.isRunning) {
				this._elapsed += t;
				var r = n(this._elapsed / this.duration, 0, 1);
				this.progress = r;
				var i = this.camera;
				if (this._elapsed < this.duration) {
					var a = this.ease(r);
					i.getScroll(this.destination.x, this.destination.y, this.current);
					var o = this.source.x + (this.current.x - this.source.x) * a, s = this.source.y + (this.current.y - this.source.y) * a;
					i.setScroll(o, s), this._onUpdate && this._onUpdate.call(this._onUpdateScope, i, r, o, s);
				} else i.centerOn(this.destination.x, this.destination.y), this._onUpdate && this._onUpdate.call(this._onUpdateScope, i, r, i.scrollX, i.scrollY), this.effectComplete();
			}
		},
		effectComplete: function() {
			this._onUpdate = null, this._onUpdateScope = null, this.isRunning = !1, this.camera.emit(a.PAN_COMPLETE, this.camera, this);
		},
		reset: function() {
			this.isRunning = !1, this._onUpdate = null, this._onUpdateScope = null;
		},
		destroy: function() {
			this.reset(), this.camera = null, this.source = null, this.destination = null;
		}
	});
})), wi = /* @__PURE__ */ e(((e, t) => {
	var n = s(), r = c(), i = gr(), a = K();
	t.exports = new r({
		initialize: function(e) {
			this.camera = e, this.isRunning = !1, this.duration = 0, this.intensity = new a(), this.progress = 0, this._elapsed = 0, this._offsetX = 0, this._offsetY = 0, this._onUpdate, this._onUpdateScope;
		},
		start: function(e, t, n, r, a) {
			return e === void 0 && (e = 100), t === void 0 && (t = .05), n === void 0 && (n = !1), r === void 0 && (r = null), a === void 0 && (a = this.camera.scene), !n && this.isRunning || (this.isRunning = !0, this.duration = e, this.progress = 0, typeof t == "number" ? this.intensity.set(t) : this.intensity.set(t.x, t.y), this._elapsed = 0, this._offsetX = 0, this._offsetY = 0, this._onUpdate = r, this._onUpdateScope = a, this.camera.emit(i.SHAKE_START, this.camera, this, e, t)), this.camera;
		},
		preRender: function() {
			this.isRunning && this.camera.matrix.translate(this._offsetX, this._offsetY);
		},
		update: function(e, t) {
			if (this.isRunning) {
				if (this._elapsed += t, this.progress = n(this._elapsed / this.duration, 0, 1), this._onUpdate && this._onUpdate.call(this._onUpdateScope, this.camera, this.progress), this._elapsed < this.duration) {
					var r = this.intensity, i = this.camera.width, a = this.camera.height, o = this.camera.zoom;
					this._offsetX = (Math.random() * r.x * i * 2 - r.x * i) * o, this._offsetY = (Math.random() * r.y * a * 2 - r.y * a) * o, this.camera.roundPixels && (this._offsetX = Math.round(this._offsetX), this._offsetY = Math.round(this._offsetY));
				} else this.effectComplete();
			}
		},
		effectComplete: function() {
			this._offsetX = 0, this._offsetY = 0, this._onUpdate = null, this._onUpdateScope = null, this.isRunning = !1, this.camera.emit(i.SHAKE_COMPLETE, this.camera, this);
		},
		reset: function() {
			this.isRunning = !1, this._offsetX = 0, this._offsetY = 0, this._onUpdate = null, this._onUpdateScope = null;
		},
		destroy: function() {
			this.reset(), this.camera = null, this.intensity = null;
		}
	});
})), Ti = /* @__PURE__ */ e(((e, t) => {
	var n = s(), r = c(), i = gr(), a = Si();
	t.exports = new r({
		initialize: function(e) {
			this.camera = e, this.isRunning = !1, this.duration = 0, this.source = 0, this.current = 0, this.destination = 0, this.ease, this.progress = 0, this._elapsed = 0, this._onUpdate, this._onUpdateScope, this.clockwise = !0, this.shortestPath = !1;
		},
		start: function(e, t, n, r, o, s, c) {
			n === void 0 && (n = 1e3), r === void 0 && (r = a.Linear), o === void 0 && (o = !1), s === void 0 && (s = null), c === void 0 && (c = this.camera.scene), t === void 0 && (t = !1), this.shortestPath = t;
			var l = e;
			e < 0 ? (l = -1 * e, this.clockwise = !1) : this.clockwise = !0;
			var u = 360 * Math.PI / 180;
			l -= Math.floor(l / u) * u;
			var d = this.camera;
			if (!o && this.isRunning) return d;
			if (this.isRunning = !0, this.duration = n, this.progress = 0, this.source = d.rotation, this.destination = l, typeof r == "string" && a.hasOwnProperty(r) ? this.ease = a[r] : typeof r == "function" && (this.ease = r), this._elapsed = 0, this._onUpdate = s, this._onUpdateScope = c, this.shortestPath) {
				var f = 0, p = 0;
				f = this.destination > this.source ? Math.abs(this.destination - this.source) : Math.abs(this.destination + u) - this.source, p = this.source > this.destination ? Math.abs(this.source - this.destination) : Math.abs(this.source + u) - this.destination, f < p ? this.clockwise = !0 : f > p && (this.clockwise = !1);
			}
			return this.camera.emit(i.ROTATE_START, this.camera, this, n, l), d;
		},
		update: function(e, t) {
			if (this.isRunning) {
				this._elapsed += t;
				var r = n(this._elapsed / this.duration, 0, 1);
				this.progress = r;
				var i = this.camera;
				if (this._elapsed < this.duration) {
					var a = this.ease(r);
					this.current = i.rotation;
					var o = 0, s = 360 * Math.PI / 180, c = this.destination, l = this.current;
					this.clockwise === !1 && (c = this.current, l = this.destination), o = c >= l ? Math.abs(c - l) : Math.abs(c + s) - l;
					var u = 0;
					u = this.clockwise ? i.rotation + o * a : i.rotation - o * a, i.rotation = u, this._onUpdate && this._onUpdate.call(this._onUpdateScope, i, r, u);
				} else i.rotation = this.destination, this._onUpdate && this._onUpdate.call(this._onUpdateScope, i, r, this.destination), this.effectComplete();
			}
		},
		effectComplete: function() {
			this._onUpdate = null, this._onUpdateScope = null, this.isRunning = !1, this.camera.emit(i.ROTATE_COMPLETE, this.camera, this);
		},
		reset: function() {
			this.isRunning = !1, this._onUpdate = null, this._onUpdateScope = null;
		},
		destroy: function() {
			this.reset(), this.camera = null, this.source = null, this.destination = null;
		}
	});
})), Ei = /* @__PURE__ */ e(((e, t) => {
	var n = s(), r = c(), i = Si(), a = gr();
	t.exports = new r({
		initialize: function(e) {
			this.camera = e, this.isRunning = !1, this.duration = 0, this.source = 1, this.destination = 1, this.ease, this.progress = 0, this._elapsed = 0, this._onUpdate, this._onUpdateScope;
		},
		start: function(e, t, n, r, o, s) {
			t === void 0 && (t = 1e3), n === void 0 && (n = i.Linear), r === void 0 && (r = !1), o === void 0 && (o = null), s === void 0 && (s = this.camera.scene);
			var c = this.camera;
			return !r && this.isRunning || (this.isRunning = !0, this.duration = t, this.progress = 0, this.source = c.zoom, this.destination = e, typeof n == "string" && i.hasOwnProperty(n) ? this.ease = i[n] : typeof n == "function" && (this.ease = n), this._elapsed = 0, this._onUpdate = o, this._onUpdateScope = s, this.camera.emit(a.ZOOM_START, this.camera, this, t, e)), c;
		},
		update: function(e, t) {
			this.isRunning && (this._elapsed += t, this.progress = n(this._elapsed / this.duration, 0, 1), this._elapsed < this.duration ? (this.camera.zoom = this.source + (this.destination - this.source) * this.ease(this.progress), this._onUpdate && this._onUpdate.call(this._onUpdateScope, this.camera, this.progress, this.camera.zoom)) : (this.camera.zoom = this.destination, this._onUpdate && this._onUpdate.call(this._onUpdateScope, this.camera, this.progress, this.destination), this.effectComplete()));
		},
		effectComplete: function() {
			this._onUpdate = null, this._onUpdateScope = null, this.isRunning = !1, this.camera.emit(a.ZOOM_COMPLETE, this.camera, this);
		},
		reset: function() {
			this.isRunning = !1, this._onUpdate = null, this._onUpdateScope = null;
		},
		destroy: function() {
			this.reset(), this.camera = null;
		}
	});
})), Di = /* @__PURE__ */ e(((e, t) => {
	t.exports = {
		Fade: Ar(),
		Flash: jr(),
		Pan: Ci(),
		Shake: wi(),
		RotateTo: Ti(),
		Zoom: Ei()
	};
})), Oi = /* @__PURE__ */ e(((e, t) => {
	t.exports = function(e, t, n) {
		return (t - e) * n + e;
	};
})), ki = /* @__PURE__ */ e(((e, t) => {
	var n = Or(), r = kr(), i = s(), a = c(), o = Zn(), l = Di(), u = gr(), d = Oi(), f = en(), p = K();
	t.exports = new a({
		Extends: n,
		Mixins: [o.PostPipeline],
		initialize: function(e, t, r, i) {
			n.call(this, e, t, r, i), this.initPostPipeline(), this.inputEnabled = !0, this.fadeEffect = new l.Fade(this), this.flashEffect = new l.Flash(this), this.shakeEffect = new l.Shake(this), this.panEffect = new l.Pan(this), this.rotateToEffect = new l.RotateTo(this), this.zoomEffect = new l.Zoom(this), this.lerp = new p(1, 1), this.followOffset = new p(), this.deadzone = null, this._follow = null;
		},
		setDeadzone: function(e, t) {
			if (e === void 0) this.deadzone = null;
			else {
				if (this.deadzone ? (this.deadzone.width = e, this.deadzone.height = t) : this.deadzone = new f(0, 0, e, t), this._follow) {
					var n = this.width / 2, i = this.height / 2, a = this._follow.x - this.followOffset.x, o = this._follow.y - this.followOffset.y;
					this.midPoint.set(a, o), this.scrollX = a - n, this.scrollY = o - i;
				}
				r(this.deadzone, this.midPoint.x, this.midPoint.y);
			}
			return this;
		},
		fadeIn: function(e, t, n, r, i, a) {
			return this.fadeEffect.start(!1, e, t, n, r, !0, i, a);
		},
		fadeOut: function(e, t, n, r, i, a) {
			return this.fadeEffect.start(!0, e, t, n, r, !0, i, a);
		},
		fadeFrom: function(e, t, n, r, i, a, o) {
			return this.fadeEffect.start(!1, e, t, n, r, i, a, o);
		},
		fade: function(e, t, n, r, i, a, o) {
			return this.fadeEffect.start(!0, e, t, n, r, i, a, o);
		},
		flash: function(e, t, n, r, i, a, o) {
			return this.flashEffect.start(e, t, n, r, i, a, o);
		},
		shake: function(e, t, n, r, i) {
			return this.shakeEffect.start(e, t, n, r, i);
		},
		pan: function(e, t, n, r, i, a, o) {
			return this.panEffect.start(e, t, n, r, i, a, o);
		},
		rotateTo: function(e, t, n, r, i, a, o) {
			return this.rotateToEffect.start(e, t, n, r, i, a, o);
		},
		zoomTo: function(e, t, n, r, i, a) {
			return this.zoomEffect.start(e, t, n, r, i, a);
		},
		preRender: function() {
			this.renderList.length = 0;
			var e = this.width, t = this.height, n = e * .5, i = t * .5, a = this.zoomX, o = this.zoomY, s = this.matrix;
			this.renderRoundPixels = this.roundPixels && Number.isInteger(a) && Number.isInteger(o);
			var c = e * this.originX, l = t * this.originY, f = this._follow, p = this.deadzone, m = this.scrollX, h = this.scrollY;
			p && r(p, this.midPoint.x, this.midPoint.y);
			var g = !1;
			if (f && !this.panEffect.isRunning) {
				var _ = this.lerp, v = f.x - this.followOffset.x, y = f.y - this.followOffset.y;
				p ? (v < p.x ? m = d(m, m - (p.x - v), _.x) : v > p.right && (m = d(m, m + (v - p.right), _.x)), y < p.y ? h = d(h, h - (p.y - y), _.y) : y > p.bottom && (h = d(h, h + (y - p.bottom), _.y))) : (m = d(m, v - c, _.x), h = d(h, y - l, _.y)), g = !0;
			}
			this.roundPixels && (m = Math.floor(m), h = Math.floor(h)), this.useBounds && (m = this.clampX(m), h = this.clampY(h)), this.scrollX = m, this.scrollY = h;
			var b = m + n, x = h + i;
			this.midPoint.set(b, x);
			var S = Math.floor(e / a + .5), C = Math.floor(t / o + .5), w = Math.floor(b - S / 2 + .5), T = Math.floor(x - C / 2 + .5);
			this.worldView.setTo(w, T, S, C), s.applyITRS(Math.floor(this.x + c + .5), Math.floor(this.y + l + .5), this.rotation, a, o), s.translate(-c, -l), this.shakeEffect.preRender(), g && this.emit(u.FOLLOW_UPDATE, this, f);
		},
		setLerp: function(e, t) {
			return e === void 0 && (e = 1), t === void 0 && (t = e), this.lerp.set(e, t), this;
		},
		setFollowOffset: function(e, t) {
			return e === void 0 && (e = 0), t === void 0 && (t = 0), this.followOffset.set(e, t), this;
		},
		startFollow: function(e, t, n, r, a, o) {
			t === void 0 && (t = !1), n === void 0 && (n = 1), r === void 0 && (r = n), a === void 0 && (a = 0), o === void 0 && (o = a), this._follow = e, this.roundPixels = t, n = i(n, 0, 1), r = i(r, 0, 1), this.lerp.set(n, r), this.followOffset.set(a, o);
			var s = this.width / 2, c = this.height / 2, l = e.x - a, u = e.y - o;
			return this.midPoint.set(l, u), this.scrollX = l - s, this.scrollY = u - c, this.useBounds && (this.scrollX = this.clampX(this.scrollX), this.scrollY = this.clampY(this.scrollY)), this;
		},
		stopFollow: function() {
			return this._follow = null, this;
		},
		resetFX: function() {
			return this.rotateToEffect.reset(), this.panEffect.reset(), this.shakeEffect.reset(), this.flashEffect.reset(), this.fadeEffect.reset(), this;
		},
		update: function(e, t) {
			this.visible && (this.rotateToEffect.update(e, t), this.panEffect.update(e, t), this.zoomEffect.update(e, t), this.shakeEffect.update(e, t), this.flashEffect.update(e, t), this.fadeEffect.update(e, t));
		},
		destroy: function() {
			this.resetFX(), n.prototype.destroy.call(this), this._follow = null, this.deadzone = null;
		}
	});
})), Ai = /* @__PURE__ */ e(((e, t) => {
	t.exports = "enterfullscreen";
})), ji = /* @__PURE__ */ e(((e, t) => {
	t.exports = "fullscreenfailed";
})), Mi = /* @__PURE__ */ e(((e, t) => {
	t.exports = "fullscreenunsupported";
})), Ni = /* @__PURE__ */ e(((e, t) => {
	t.exports = "leavefullscreen";
})), Pi = /* @__PURE__ */ e(((e, t) => {
	t.exports = "orientationchange";
})), Fi = /* @__PURE__ */ e(((e, t) => {
	t.exports = "resize";
})), Ii = /* @__PURE__ */ e(((e, t) => {
	t.exports = {
		ENTER_FULLSCREEN: Ai(),
		FULLSCREEN_FAILED: ji(),
		FULLSCREEN_UNSUPPORTED: Mi(),
		LEAVE_FULLSCREEN: Ni(),
		ORIENTATION_CHANGE: Pi(),
		RESIZE: Fi()
	};
})), Li = /* @__PURE__ */ e(((e, t) => {
	var n = ki(), r = c(), i = V(), a = q(), o = Ht(), s = Ii(), l = J(), u = new r({
		initialize: function(e) {
			this.scene = e, this.systems = e.sys, this.roundPixels = e.sys.game.config.roundPixels, this.cameras = [], this.main, this.default, e.sys.events.once(l.BOOT, this.boot, this), e.sys.events.on(l.START, this.start, this);
		},
		boot: function() {
			var e = this.systems;
			e.settings.cameras ? this.fromJSON(e.settings.cameras) : this.add(), this.main = this.cameras[0], this.default = new n(0, 0, e.scale.width, e.scale.height).setScene(this.scene), e.game.scale.on(s.RESIZE, this.onResize, this), this.systems.events.once(l.DESTROY, this.destroy, this);
		},
		start: function() {
			if (!this.main) {
				var e = this.systems;
				e.settings.cameras ? this.fromJSON(e.settings.cameras) : this.add(), this.main = this.cameras[0];
			}
			var t = this.systems.events;
			t.on(l.UPDATE, this.update, this), t.once(l.SHUTDOWN, this.shutdown, this);
		},
		add: function(e, t, r, i, a, o) {
			e === void 0 && (e = 0), t === void 0 && (t = 0), r === void 0 && (r = this.scene.sys.scale.width), i === void 0 && (i = this.scene.sys.scale.height), a === void 0 && (a = !1), o === void 0 && (o = "");
			var s = new n(e, t, r, i);
			return s.setName(o), s.setScene(this.scene), s.setRoundPixels(this.roundPixels), s.id = this.getNextID(), this.cameras.push(s), a && (this.main = s), s;
		},
		addExisting: function(e, t) {
			return t === void 0 && (t = !1), this.cameras.indexOf(e) === -1 ? (e.id = this.getNextID(), e.setRoundPixels(this.roundPixels), this.cameras.push(e), t && (this.main = e), e) : null;
		},
		getNextID: function() {
			for (var e = this.cameras, t = 1, n = 0; n < 32; n++) {
				for (var r = !1, i = 0; i < e.length; i++) {
					var a = e[i];
					a && a.id === t && (r = !0);
				}
				if (r) t <<= 1;
				else return t;
			}
			return 0;
		},
		getTotal: function(e) {
			e === void 0 && (e = !1);
			for (var t = 0, n = this.cameras, r = 0; r < n.length; r++) {
				var i = n[r];
				(!e || e && i.visible) && t++;
			}
			return t;
		},
		fromJSON: function(e) {
			Array.isArray(e) || (e = [e]);
			for (var t = this.scene.sys.scale.width, n = this.scene.sys.scale.height, r = 0; r < e.length; r++) {
				var a = e[r], o = i(a, "x", 0), s = i(a, "y", 0), c = i(a, "width", t), l = i(a, "height", n), u = this.add(o, s, c, l);
				u.name = i(a, "name", ""), u.zoom = i(a, "zoom", 1), u.rotation = i(a, "rotation", 0), u.scrollX = i(a, "scrollX", 0), u.scrollY = i(a, "scrollY", 0), u.roundPixels = i(a, "roundPixels", !1), u.visible = i(a, "visible", !0);
				var d = i(a, "backgroundColor", !1);
				d && u.setBackgroundColor(d);
				var f = i(a, "bounds", null);
				if (f) {
					var p = i(f, "x", 0), m = i(f, "y", 0), h = i(f, "width", t), g = i(f, "height", n);
					u.setBounds(p, m, h, g);
				}
			}
			return this;
		},
		getCamera: function(e) {
			for (var t = this.cameras, n = 0; n < t.length; n++) if (t[n].name === e) return t[n];
			return null;
		},
		getCamerasBelowPointer: function(e) {
			for (var t = this.cameras, n = e.x, r = e.y, i = [], a = 0; a < t.length; a++) {
				var s = t[a];
				s.visible && s.inputEnabled && o(s, n, r) && i.unshift(s);
			}
			return i;
		},
		remove: function(e, t) {
			t === void 0 && (t = !0), Array.isArray(e) || (e = [e]);
			for (var n = 0, r = this.cameras, i = 0; i < e.length; i++) {
				var a = r.indexOf(e[i]);
				a !== -1 && (t ? r[a].destroy() : r[a].renderList = [], r.splice(a, 1), n++);
			}
			return !this.main && r[0] && (this.main = r[0]), n;
		},
		render: function(e, t) {
			for (var n = this.scene, r = this.cameras, i = 0; i < r.length; i++) {
				var a = r[i];
				if (a.visible && a.alpha > 0) {
					a.preRender();
					var o = this.getVisibleChildren(t.getChildren(), a);
					e.render(n, o, a);
				}
			}
		},
		getVisibleChildren: function(e, t) {
			return e.filter(function(e) {
				return e.willRender(t);
			});
		},
		resetAll: function() {
			for (var e = 0; e < this.cameras.length; e++) this.cameras[e].destroy();
			return this.cameras = [], this.main = this.add(), this.main;
		},
		update: function(e, t) {
			for (var n = 0; n < this.cameras.length; n++) this.cameras[n].update(e, t);
		},
		onResize: function(e, t, n, r, i) {
			for (var a = 0; a < this.cameras.length; a++) {
				var o = this.cameras[a];
				o._x === 0 && o._y === 0 && o._width === r && o._height === i && o.setSize(t.width, t.height);
			}
		},
		resize: function(e, t) {
			for (var n = 0; n < this.cameras.length; n++) this.cameras[n].setSize(e, t);
		},
		shutdown: function() {
			this.main = void 0;
			for (var e = 0; e < this.cameras.length; e++) this.cameras[e].destroy();
			this.cameras = [];
			var t = this.systems.events;
			t.off(l.UPDATE, this.update, this), t.off(l.SHUTDOWN, this.shutdown, this);
		},
		destroy: function() {
			this.shutdown(), this.default.destroy(), this.systems.events.off(l.START, this.start, this), this.systems.events.off(l.DESTROY, this.destroy, this), this.systems.game.scale.off(s.RESIZE, this.onResize, this), this.scene = null, this.systems = null;
		}
	});
	a.register("CameraManager", u, "cameras"), t.exports = u;
})), Ri = /* @__PURE__ */ e(((e, t) => {
	t.exports = {
		Camera: ki(),
		BaseCamera: Or(),
		CameraManager: Li(),
		Effects: Di(),
		Events: gr()
	};
})), zi = /* @__PURE__ */ e(((e, t) => {
	t.exports = {
		Global: [
			"game",
			"anims",
			"cache",
			"plugins",
			"registry",
			"scale",
			"sound",
			"textures",
			"renderer"
		],
		CoreScene: [
			"EventEmitter",
			"CameraManager",
			"GameObjectCreator",
			"GameObjectFactory",
			"ScenePlugin",
			"DisplayList",
			"UpdateList"
		],
		DefaultScene: [
			"Clock",
			"DataManagerPlugin",
			"InputPlugin",
			"Loader",
			"TweenManager",
			"LightsPlugin"
		]
	};
})), X = /* @__PURE__ */ e(((e, t) => {
	t.exports = function() {};
})), Bi = /* @__PURE__ */ e(((e, t) => {
	t.exports = function(e, t, n, r) {
		return Math.atan2(r - t, n - e);
	};
})), Vi = /* @__PURE__ */ e(((e, t) => {
	t.exports = function(e, t) {
		return Math.atan2(t.y - e.y, t.x - e.x);
	};
})), Hi = /* @__PURE__ */ e(((e, t) => {
	t.exports = function(e, t) {
		return Math.atan2(t.x - e.x, t.y - e.y);
	};
})), Ui = /* @__PURE__ */ e(((e, t) => {
	t.exports = function(e, t, n, r) {
		return Math.atan2(n - e, r - t);
	};
})), Wi = /* @__PURE__ */ e(((e, t) => {
	var n = H();
	t.exports = function(e) {
		return e > Math.PI && (e -= n.PI2), Math.abs(((e + n.TAU) % n.PI2 - n.PI2) % n.PI2);
	};
})), Gi = /* @__PURE__ */ e(((e, t) => {
	t.exports = function(e) {
		return e %= 2 * Math.PI, e >= 0 ? e : e + 2 * Math.PI;
	};
})), Ki = /* @__PURE__ */ e(((e, t) => {
	var n = Gi();
	t.exports = function(e, t) {
		return n(t - e);
	};
})), qi = /* @__PURE__ */ e(((e, t) => {
	var n = Gi(), r = 2 * Math.PI;
	t.exports = function(e, t) {
		var i = n(t - e);
		return i > 0 && (i -= r), i;
	};
})), Ji = /* @__PURE__ */ e(((e, t) => {
	var n = qn();
	t.exports = function(e, t) {
		return n(t - e);
	};
})), Yi = /* @__PURE__ */ e(((e, t) => {
	t.exports = function(e, t) {
		return Math.random() * (t - e) + e;
	};
})), Xi = /* @__PURE__ */ e(((e, t) => {
	var n = Yi();
	t.exports = function() {
		return n(-Math.PI, Math.PI);
	};
})), Zi = /* @__PURE__ */ e(((e, t) => {
	var n = Yi();
	t.exports = function() {
		return n(-180, 180);
	};
})), Qi = /* @__PURE__ */ e(((e, t) => {
	var n = Gi();
	t.exports = function(e) {
		return n(e + Math.PI);
	};
})), $i = /* @__PURE__ */ e(((e, t) => {
	var n = H();
	t.exports = function(e, t, r) {
		return r === void 0 && (r = .05), e === t || (Math.abs(t - e) <= r || Math.abs(t - e) >= n.PI2 - r ? e = t : (Math.abs(t - e) > Math.PI && (t < e ? t += n.PI2 : t -= n.PI2), t > e ? e += r : t < e && (e -= r))), e;
	};
})), ea = /* @__PURE__ */ e(((e, t) => {
	t.exports = function(e, t) {
		var n = t - e;
		return n === 0 ? 0 : n - Math.floor((n - -180) / 360) * 360;
	};
})), ta = /* @__PURE__ */ e(((e, t) => {
	t.exports = {
		Between: Bi(),
		BetweenPoints: Vi(),
		BetweenPointsY: Hi(),
		BetweenY: Ui(),
		CounterClockwise: Wi(),
		GetClockwiseDistance: Ki(),
		GetCounterClockwiseDistance: qi(),
		GetShortestDistance: Ji(),
		Normalize: Gi(),
		Random: Xi(),
		RandomDegrees: Zi(),
		Reverse: Qi(),
		RotateTo: $i(),
		ShortestBetween: ea(),
		Wrap: qn(),
		WrapDegrees: Jn()
	};
})), na = /* @__PURE__ */ e(((e, t) => {
	t.exports = function(e, t, n, r) {
		var i = e - n, a = t - r;
		return Math.sqrt(i * i + a * a);
	};
})), ra = /* @__PURE__ */ e(((e, t) => {
	t.exports = function(e, t) {
		var n = e.x - t.x, r = e.y - t.y;
		return Math.sqrt(n * n + r * r);
	};
})), ia = /* @__PURE__ */ e(((e, t) => {
	t.exports = function(e, t) {
		var n = e.x - t.x, r = e.y - t.y;
		return n * n + r * r;
	};
})), aa = /* @__PURE__ */ e(((e, t) => {
	t.exports = function(e, t, n, r) {
		return Math.max(Math.abs(e - n), Math.abs(t - r));
	};
})), oa = /* @__PURE__ */ e(((e, t) => {
	t.exports = function(e, t, n, r, i) {
		return i === void 0 && (i = 2), Math.sqrt((n - e) ** +i + (r - t) ** +i);
	};
})), sa = /* @__PURE__ */ e(((e, t) => {
	t.exports = function(e, t, n, r) {
		return Math.abs(e - n) + Math.abs(t - r);
	};
})), ca = /* @__PURE__ */ e(((e, t) => {
	t.exports = function(e, t, n, r) {
		var i = e - n, a = t - r;
		return i * i + a * a;
	};
})), la = /* @__PURE__ */ e(((e, t) => {
	t.exports = {
		Between: na(),
		BetweenPoints: ra(),
		BetweenPointsSquared: ia(),
		Chebyshev: aa(),
		Power: oa(),
		Snake: sa(),
		Squared: ca()
	};
})), ua = /* @__PURE__ */ e(((e, t) => {
	t.exports = {
		Back: Fr(),
		Bounce: zr(),
		Circular: Ur(),
		Cubic: qr(),
		Elastic: Zr(),
		Expo: ti(),
		Linear: ri(),
		Quadratic: si(),
		Quartic: di(),
		Quintic: hi(),
		Sine: yi(),
		Stepped: xi()
	};
})), da = /* @__PURE__ */ e(((e, t) => {
	t.exports = function(e, t) {
		return t === void 0 && (t = 1e-4), Math.ceil(e - t);
	};
})), fa = /* @__PURE__ */ e(((e, t) => {
	t.exports = function(e, t) {
		return t === void 0 && (t = 1e-4), Math.floor(e + t);
	};
})), pa = /* @__PURE__ */ e(((e, t) => {
	t.exports = function(e, t, n) {
		return n === void 0 && (n = 1e-4), e > t - n;
	};
})), ma = /* @__PURE__ */ e(((e, t) => {
	t.exports = function(e, t, n) {
		return n === void 0 && (n = 1e-4), e < t + n;
	};
})), ha = /* @__PURE__ */ e(((e, t) => {
	t.exports = {
		Ceil: da(),
		Equal: Zt(),
		Floor: fa(),
		GreaterThan: pa(),
		LessThan: ma()
	};
})), ga = /* @__PURE__ */ e(((e, t) => {
	t.exports = function(e) {
		if (e === 0) return 1;
		for (var t = e; --e;) t *= e;
		return t;
	};
})), _a = /* @__PURE__ */ e(((e, t) => {
	var n = ga();
	t.exports = function(e, t) {
		return n(e) / n(t) / n(e - t);
	};
})), va = /* @__PURE__ */ e(((e, t) => {
	var n = _a();
	t.exports = function(e, t) {
		for (var r = 0, i = e.length - 1, a = 0; a <= i; a++) r += (1 - t) ** (i - a) * t ** +a * e[a] * n(i, a);
		return r;
	};
})), ya = /* @__PURE__ */ e(((e, t) => {
	t.exports = function(e, t, n, r, i) {
		var a = (r - t) * .5, o = (i - n) * .5, s = e * e, c = e * s;
		return (2 * n - 2 * r + a + o) * c + (-3 * n + 3 * r - 2 * a - o) * s + a * e + n;
	};
})), ba = /* @__PURE__ */ e(((e, t) => {
	var n = ya();
	t.exports = function(e, t) {
		var r = e.length - 1, i = r * t, a = Math.floor(i);
		return e[0] === e[r] ? (t < 0 && (a = Math.floor(i = r * (1 + t))), n(i - a, e[(a - 1 + r) % r], e[a], e[(a + 1) % r], e[(a + 2) % r])) : t < 0 ? e[0] - (n(-i, e[0], e[0], e[1], e[1]) - e[0]) : t > 1 ? e[r] - (n(i - r, e[r], e[r], e[r - 1], e[r - 1]) - e[r]) : n(i - a, e[a ? a - 1 : 0], e[a], e[r < a + 1 ? r : a + 1], e[r < a + 2 ? r : a + 2]);
	};
})), xa = /* @__PURE__ */ e(((e, t) => {
	function n(e, t) {
		var n = 1 - e;
		return n * n * n * t;
	}
	function r(e, t) {
		var n = 1 - e;
		return 3 * n * n * e * t;
	}
	function i(e, t) {
		return 3 * (1 - e) * e * e * t;
	}
	function a(e, t) {
		return e * e * e * t;
	}
	t.exports = function(e, t, o, s, c) {
		return n(e, t) + r(e, o) + i(e, s) + a(e, c);
	};
})), Sa = /* @__PURE__ */ e(((e, t) => {
	var n = Oi();
	t.exports = function(e, t) {
		var r = e.length - 1, i = r * t, a = Math.floor(i);
		return t < 0 ? n(e[0], e[1], i) : t > 1 ? n(e[r], e[r - 1], r - i) : n(e[a], e[a + 1 > r ? r : a + 1], i - a);
	};
})), Ca = /* @__PURE__ */ e(((e, t) => {
	function n(e, t) {
		var n = 1 - e;
		return n * n * t;
	}
	function r(e, t) {
		return 2 * (1 - e) * e * t;
	}
	function i(e, t) {
		return e * e * t;
	}
	t.exports = function(e, t, a, o) {
		return n(e, t) + r(e, a) + i(e, o);
	};
})), wa = /* @__PURE__ */ e(((e, t) => {
	t.exports = function(e, t, n) {
		return e <= t ? 0 : e >= n ? 1 : (e = (e - t) / (n - t), e * e * (3 - 2 * e));
	};
})), Ta = /* @__PURE__ */ e(((e, t) => {
	var n = wa();
	t.exports = function(e, t, r) {
		return t + (r - t) * n(e, 0, 1);
	};
})), Ea = /* @__PURE__ */ e(((e, t) => {
	t.exports = function(e, t, n) {
		return e = Math.max(0, Math.min(1, (e - t) / (n - t))), e * e * e * (e * (e * 6 - 15) + 10);
	};
})), Da = /* @__PURE__ */ e(((e, t) => {
	var n = Ea();
	t.exports = function(e, t, r) {
		return t + (r - t) * n(e, 0, 1);
	};
})), Oa = /* @__PURE__ */ e(((e, t) => {
	t.exports = {
		Bezier: va(),
		CatmullRom: ba(),
		CubicBezier: xa(),
		Linear: Sa(),
		QuadraticBezier: Ca(),
		SmoothStep: Ta(),
		SmootherStep: Da()
	};
})), ka = /* @__PURE__ */ e(((e, t) => {
	t.exports = function(e) {
		var t = Math.log(e) / .6931471805599453;
		return 1 << Math.ceil(t);
	};
})), Aa = /* @__PURE__ */ e(((e, t) => {
	t.exports = function(e, t) {
		return e > 0 && !(e & e - 1) && t > 0 && !(t & t - 1);
	};
})), ja = /* @__PURE__ */ e(((e, t) => {
	t.exports = function(e) {
		return e > 0 && !(e & e - 1);
	};
})), Ma = /* @__PURE__ */ e(((e, t) => {
	t.exports = {
		GetNext: ka(),
		IsSize: Aa(),
		IsValue: ja()
	};
})), Na = /* @__PURE__ */ e(((e, t) => {
	t.exports = function(e, t, n, r) {
		return n === void 0 && (n = 0), t === 0 ? e : (e -= n, e = t * Math.ceil(e / t), r ? (n + e) / t : n + e);
	};
})), Pa = /* @__PURE__ */ e(((e, t) => {
	t.exports = function(e, t, n, r) {
		return n === void 0 && (n = 0), t === 0 ? e : (e -= n, e = t * Math.floor(e / t), r ? (n + e) / t : n + e);
	};
})), Fa = /* @__PURE__ */ e(((e, t) => {
	t.exports = function(e, t, n, r) {
		return n === void 0 && (n = 0), t === 0 ? e : (e -= n, e = t * Math.round(e / t), r ? (n + e) / t : n + e);
	};
})), Ia = /* @__PURE__ */ e(((e, t) => {
	t.exports = {
		Ceil: Na(),
		Floor: Pa(),
		To: Fa()
	};
})), La = /* @__PURE__ */ e(((e, t) => {
	t.exports = new (c())({
		initialize: function(e) {
			e === void 0 && (e = [(Date.now() * Math.random()).toString()]), this.c = 1, this.s0 = 0, this.s1 = 0, this.s2 = 0, this.n = 0, this.signs = [-1, 1], e && this.init(e);
		},
		rnd: function() {
			var e = 2091639 * this.s0 + this.c * 23283064365386963e-26;
			return this.c = e | 0, this.s0 = this.s1, this.s1 = this.s2, this.s2 = e - this.c, this.s2;
		},
		hash: function(e) {
			var t, n = this.n;
			e = e.toString();
			for (var r = 0; r < e.length; r++) n += e.charCodeAt(r), t = .02519603282416938 * n, n = t >>> 0, t -= n, t *= n, n = t >>> 0, t -= n, n += t * 4294967296;
			return this.n = n, (n >>> 0) * 23283064365386963e-26;
		},
		init: function(e) {
			typeof e == "string" ? this.state(e) : this.sow(e);
		},
		sow: function(e) {
			if (this.n = 4022871197, this.s0 = this.hash(" "), this.s1 = this.hash(" "), this.s2 = this.hash(" "), this.c = 1, e) for (var t = 0; t < e.length && e[t] != null; t++) {
				var n = e[t];
				this.s0 -= this.hash(n), this.s0 += ~~(this.s0 < 0), this.s1 -= this.hash(n), this.s1 += ~~(this.s1 < 0), this.s2 -= this.hash(n), this.s2 += ~~(this.s2 < 0);
			}
		},
		integer: function() {
			return this.rnd() * 4294967296;
		},
		frac: function() {
			return this.rnd() + (this.rnd() * 2097152 | 0) * 11102230246251565e-32;
		},
		real: function() {
			return this.integer() + this.frac();
		},
		integerInRange: function(e, t) {
			return Math.floor(this.realInRange(0, t - e + 1) + e);
		},
		between: function(e, t) {
			return Math.floor(this.realInRange(0, t - e + 1) + e);
		},
		realInRange: function(e, t) {
			return this.frac() * (t - e) + e;
		},
		normal: function() {
			return 1 - 2 * this.frac();
		},
		uuid: function() {
			var e = "", t = "";
			for (t = e = ""; e++ < 36; t += ~e % 5 | e * 3 & 4 ? (e ^ 15 ? 8 ^ this.frac() * (e ^ 20 ? 16 : 4) : 4).toString(16) : "-");
			return t;
		},
		pick: function(e) {
			return e[this.integerInRange(0, e.length - 1)];
		},
		sign: function() {
			return this.pick(this.signs);
		},
		weightedPick: function(e) {
			return e[~~(this.frac() ** 2 * (e.length - .5) + .5)];
		},
		timestamp: function(e, t) {
			return this.realInRange(e || 9466848e5, t || 1577862e6);
		},
		angle: function() {
			return this.integerInRange(-180, 180);
		},
		rotation: function() {
			return this.realInRange(-3.1415926, 3.1415926);
		},
		state: function(e) {
			return typeof e == "string" && e.match(/^!rnd/) && (e = e.split(","), this.c = parseFloat(e[1]), this.s0 = parseFloat(e[2]), this.s1 = parseFloat(e[3]), this.s2 = parseFloat(e[4])), [
				"!rnd",
				this.c,
				this.s0,
				this.s1,
				this.s2
			].join(",");
		},
		shuffle: function(e) {
			for (var t = e.length - 1; t > 0; t--) {
				var n = Math.floor(this.frac() * (t + 1)), r = e[n];
				e[n] = e[t], e[t] = r;
			}
			return e;
		}
	});
})), Ra = /* @__PURE__ */ e(((e, t) => {
	t.exports = function(e) {
		for (var t = 0, n = 0; n < e.length; n++) t += +e[n];
		return t / e.length;
	};
})), za = /* @__PURE__ */ e(((e, t) => {
	t.exports = function(e, t, n) {
		t === void 0 && (t = 0), n === void 0 && (n = 10);
		var r = n ** +-t;
		return Math.ceil(e * r) / r;
	};
})), Ba = /* @__PURE__ */ e(((e, t) => {
	t.exports = function(e, t) {
		return Math.abs(e - t);
	};
})), Va = /* @__PURE__ */ e(((e, t) => {
	var n = new (c())({
		initialize: function(e, t, n) {
			this.x = 0, this.y = 0, this.z = 0, typeof e == "object" ? (this.x = e.x || 0, this.y = e.y || 0, this.z = e.z || 0) : (this.x = e || 0, this.y = t || 0, this.z = n || 0);
		},
		up: function() {
			return this.x = 0, this.y = 1, this.z = 0, this;
		},
		min: function(e) {
			return this.x = Math.min(this.x, e.x), this.y = Math.min(this.y, e.y), this.z = Math.min(this.z, e.z), this;
		},
		max: function(e) {
			return this.x = Math.max(this.x, e.x), this.y = Math.max(this.y, e.y), this.z = Math.max(this.z, e.z), this;
		},
		clone: function() {
			return new n(this.x, this.y, this.z);
		},
		addVectors: function(e, t) {
			return this.x = e.x + t.x, this.y = e.y + t.y, this.z = e.z + t.z, this;
		},
		subVectors: function(e, t) {
			return this.x = e.x - t.x, this.y = e.y - t.y, this.z = e.z - t.z, this;
		},
		crossVectors: function(e, t) {
			var n = e.x, r = e.y, i = e.z, a = t.x, o = t.y, s = t.z;
			return this.x = r * s - i * o, this.y = i * a - n * s, this.z = n * o - r * a, this;
		},
		equals: function(e) {
			return this.x === e.x && this.y === e.y && this.z === e.z;
		},
		copy: function(e) {
			return this.x = e.x, this.y = e.y, this.z = e.z || 0, this;
		},
		set: function(e, t, n) {
			return typeof e == "object" ? (this.x = e.x || 0, this.y = e.y || 0, this.z = e.z || 0) : (this.x = e || 0, this.y = t || 0, this.z = n || 0), this;
		},
		setFromMatrixPosition: function(e) {
			return this.fromArray(e.val, 12);
		},
		setFromMatrixColumn: function(e, t) {
			return this.fromArray(e.val, t * 4);
		},
		fromArray: function(e, t) {
			return t === void 0 && (t = 0), this.x = e[t], this.y = e[t + 1], this.z = e[t + 2], this;
		},
		add: function(e) {
			return this.x += e.x, this.y += e.y, this.z += e.z || 0, this;
		},
		addScalar: function(e) {
			return this.x += e, this.y += e, this.z += e, this;
		},
		addScale: function(e, t) {
			return this.x += e.x * t, this.y += e.y * t, this.z += e.z * t || 0, this;
		},
		subtract: function(e) {
			return this.x -= e.x, this.y -= e.y, this.z -= e.z || 0, this;
		},
		multiply: function(e) {
			return this.x *= e.x, this.y *= e.y, this.z *= e.z || 1, this;
		},
		scale: function(e) {
			return isFinite(e) ? (this.x *= e, this.y *= e, this.z *= e) : (this.x = 0, this.y = 0, this.z = 0), this;
		},
		divide: function(e) {
			return this.x /= e.x, this.y /= e.y, this.z /= e.z || 1, this;
		},
		negate: function() {
			return this.x = -this.x, this.y = -this.y, this.z = -this.z, this;
		},
		distance: function(e) {
			var t = e.x - this.x, n = e.y - this.y, r = e.z - this.z || 0;
			return Math.sqrt(t * t + n * n + r * r);
		},
		distanceSq: function(e) {
			var t = e.x - this.x, n = e.y - this.y, r = e.z - this.z || 0;
			return t * t + n * n + r * r;
		},
		length: function() {
			var e = this.x, t = this.y, n = this.z;
			return Math.sqrt(e * e + t * t + n * n);
		},
		lengthSq: function() {
			var e = this.x, t = this.y, n = this.z;
			return e * e + t * t + n * n;
		},
		normalize: function() {
			var e = this.x, t = this.y, n = this.z, r = e * e + t * t + n * n;
			return r > 0 && (r = 1 / Math.sqrt(r), this.x = e * r, this.y = t * r, this.z = n * r), this;
		},
		dot: function(e) {
			return this.x * e.x + this.y * e.y + this.z * e.z;
		},
		cross: function(e) {
			var t = this.x, n = this.y, r = this.z, i = e.x, a = e.y, o = e.z;
			return this.x = n * o - r * a, this.y = r * i - t * o, this.z = t * a - n * i, this;
		},
		lerp: function(e, t) {
			t === void 0 && (t = 0);
			var n = this.x, r = this.y, i = this.z;
			return this.x = n + t * (e.x - n), this.y = r + t * (e.y - r), this.z = i + t * (e.z - i), this;
		},
		applyMatrix3: function(e) {
			var t = this.x, n = this.y, r = this.z, i = e.val;
			return this.x = i[0] * t + i[3] * n + i[6] * r, this.y = i[1] * t + i[4] * n + i[7] * r, this.z = i[2] * t + i[5] * n + i[8] * r, this;
		},
		applyMatrix4: function(e) {
			var t = this.x, n = this.y, r = this.z, i = e.val, a = 1 / (i[3] * t + i[7] * n + i[11] * r + i[15]);
			return this.x = (i[0] * t + i[4] * n + i[8] * r + i[12]) * a, this.y = (i[1] * t + i[5] * n + i[9] * r + i[13]) * a, this.z = (i[2] * t + i[6] * n + i[10] * r + i[14]) * a, this;
		},
		transformMat3: function(e) {
			var t = this.x, n = this.y, r = this.z, i = e.val;
			return this.x = t * i[0] + n * i[3] + r * i[6], this.y = t * i[1] + n * i[4] + r * i[7], this.z = t * i[2] + n * i[5] + r * i[8], this;
		},
		transformMat4: function(e) {
			var t = this.x, n = this.y, r = this.z, i = e.val;
			return this.x = i[0] * t + i[4] * n + i[8] * r + i[12], this.y = i[1] * t + i[5] * n + i[9] * r + i[13], this.z = i[2] * t + i[6] * n + i[10] * r + i[14], this;
		},
		transformCoordinates: function(e) {
			var t = this.x, n = this.y, r = this.z, i = e.val, a = t * i[0] + n * i[4] + r * i[8] + i[12], o = t * i[1] + n * i[5] + r * i[9] + i[13], s = t * i[2] + n * i[6] + r * i[10] + i[14], c = t * i[3] + n * i[7] + r * i[11] + i[15];
			return this.x = a / c, this.y = o / c, this.z = s / c, this;
		},
		transformQuat: function(e) {
			var t = this.x, n = this.y, r = this.z, i = e.x, a = e.y, o = e.z, s = e.w, c = s * t + a * r - o * n, l = s * n + o * t - i * r, u = s * r + i * n - a * t, d = -i * t - a * n - o * r;
			return this.x = c * s + d * -i + l * -o - u * -a, this.y = l * s + d * -a + u * -i - c * -o, this.z = u * s + d * -o + c * -a - l * -i, this;
		},
		project: function(e) {
			var t = this.x, n = this.y, r = this.z, i = e.val, a = i[0], o = i[1], s = i[2], c = i[3], l = i[4], u = i[5], d = i[6], f = i[7], p = i[8], m = i[9], h = i[10], g = i[11], _ = i[12], v = i[13], y = i[14], b = i[15], x = 1 / (t * c + n * f + r * g + b);
			return this.x = (t * a + n * l + r * p + _) * x, this.y = (t * o + n * u + r * m + v) * x, this.z = (t * s + n * d + r * h + y) * x, this;
		},
		projectViewMatrix: function(e, t) {
			return this.applyMatrix4(e).applyMatrix4(t);
		},
		unprojectViewMatrix: function(e, t) {
			return this.applyMatrix4(e).applyMatrix4(t);
		},
		unproject: function(e, t) {
			var n = e.x, r = e.y, i = e.z, a = e.w, o = this.x - n, s = a - this.y - 1 - r, c = this.z;
			return this.x = 2 * o / i - 1, this.y = 2 * s / a - 1, this.z = 2 * c - 1, this.project(t);
		},
		reset: function() {
			return this.x = 0, this.y = 0, this.z = 0, this;
		}
	});
	n.ZERO = new n(), n.RIGHT = new n(1, 0, 0), n.LEFT = new n(-1, 0, 0), n.UP = new n(0, -1, 0), n.DOWN = new n(0, 1, 0), n.FORWARD = new n(0, 0, 1), n.BACK = new n(0, 0, -1), n.ONE = new n(1, 1, 1), t.exports = n;
})), Ha = /* @__PURE__ */ e(((e, t) => {
	var n = c(), r = Va(), i = 1e-6, a = new n({
		initialize: function(e) {
			this.val = /* @__PURE__ */ new Float32Array(16), e ? this.copy(e) : this.identity();
		},
		clone: function() {
			return new a(this);
		},
		set: function(e) {
			return this.copy(e);
		},
		setValues: function(e, t, n, r, i, a, o, s, c, l, u, d, f, p, m, h) {
			var g = this.val;
			return g[0] = e, g[1] = t, g[2] = n, g[3] = r, g[4] = i, g[5] = a, g[6] = o, g[7] = s, g[8] = c, g[9] = l, g[10] = u, g[11] = d, g[12] = f, g[13] = p, g[14] = m, g[15] = h, this;
		},
		copy: function(e) {
			var t = e.val;
			return this.setValues(t[0], t[1], t[2], t[3], t[4], t[5], t[6], t[7], t[8], t[9], t[10], t[11], t[12], t[13], t[14], t[15]);
		},
		fromArray: function(e) {
			return this.setValues(e[0], e[1], e[2], e[3], e[4], e[5], e[6], e[7], e[8], e[9], e[10], e[11], e[12], e[13], e[14], e[15]);
		},
		zero: function() {
			return this.setValues(0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0);
		},
		transform: function(e, t, n) {
			var r = o.fromQuat(n).val, i = t.x, a = t.y, s = t.z;
			return this.setValues(r[0] * i, r[1] * i, r[2] * i, 0, r[4] * a, r[5] * a, r[6] * a, 0, r[8] * s, r[9] * s, r[10] * s, 0, e.x, e.y, e.z, 1);
		},
		xyz: function(e, t, n) {
			this.identity();
			var r = this.val;
			return r[12] = e, r[13] = t, r[14] = n, this;
		},
		scaling: function(e, t, n) {
			this.zero();
			var r = this.val;
			return r[0] = e, r[5] = t, r[10] = n, r[15] = 1, this;
		},
		identity: function() {
			return this.setValues(1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1);
		},
		transpose: function() {
			var e = this.val, t = e[1], n = e[2], r = e[3], i = e[6], a = e[7], o = e[11];
			return e[1] = e[4], e[2] = e[8], e[3] = e[12], e[4] = t, e[6] = e[9], e[7] = e[13], e[8] = n, e[9] = i, e[11] = e[14], e[12] = r, e[13] = a, e[14] = o, this;
		},
		getInverse: function(e) {
			return this.copy(e), this.invert();
		},
		invert: function() {
			var e = this.val, t = e[0], n = e[1], r = e[2], i = e[3], a = e[4], o = e[5], s = e[6], c = e[7], l = e[8], u = e[9], d = e[10], f = e[11], p = e[12], m = e[13], h = e[14], g = e[15], _ = t * o - n * a, v = t * s - r * a, y = t * c - i * a, b = n * s - r * o, x = n * c - i * o, S = r * c - i * s, C = l * m - u * p, w = l * h - d * p, T = l * g - f * p, E = u * h - d * m, D = u * g - f * m, O = d * g - f * h, k = _ * O - v * D + y * E + b * T - x * w + S * C;
			return k ? (k = 1 / k, this.setValues((o * O - s * D + c * E) * k, (r * D - n * O - i * E) * k, (m * S - h * x + g * b) * k, (d * x - u * S - f * b) * k, (s * T - a * O - c * w) * k, (t * O - r * T + i * w) * k, (h * y - p * S - g * v) * k, (l * S - d * y + f * v) * k, (a * D - o * T + c * C) * k, (n * T - t * D - i * C) * k, (p * x - m * y + g * _) * k, (u * y - l * x - f * _) * k, (o * w - a * E - s * C) * k, (t * E - n * w + r * C) * k, (m * v - p * b - h * _) * k, (l * b - u * v + d * _) * k)) : this;
		},
		adjoint: function() {
			var e = this.val, t = e[0], n = e[1], r = e[2], i = e[3], a = e[4], o = e[5], s = e[6], c = e[7], l = e[8], u = e[9], d = e[10], f = e[11], p = e[12], m = e[13], h = e[14], g = e[15];
			return this.setValues(o * (d * g - f * h) - u * (s * g - c * h) + m * (s * f - c * d), -(n * (d * g - f * h) - u * (r * g - i * h) + m * (r * f - i * d)), n * (s * g - c * h) - o * (r * g - i * h) + m * (r * c - i * s), -(n * (s * f - c * d) - o * (r * f - i * d) + u * (r * c - i * s)), -(a * (d * g - f * h) - l * (s * g - c * h) + p * (s * f - c * d)), t * (d * g - f * h) - l * (r * g - i * h) + p * (r * f - i * d), -(t * (s * g - c * h) - a * (r * g - i * h) + p * (r * c - i * s)), t * (s * f - c * d) - a * (r * f - i * d) + l * (r * c - i * s), a * (u * g - f * m) - l * (o * g - c * m) + p * (o * f - c * u), -(t * (u * g - f * m) - l * (n * g - i * m) + p * (n * f - i * u)), t * (o * g - c * m) - a * (n * g - i * m) + p * (n * c - i * o), -(t * (o * f - c * u) - a * (n * f - i * u) + l * (n * c - i * o)), -(a * (u * h - d * m) - l * (o * h - s * m) + p * (o * d - s * u)), t * (u * h - d * m) - l * (n * h - r * m) + p * (n * d - r * u), -(t * (o * h - s * m) - a * (n * h - r * m) + p * (n * s - r * o)), t * (o * d - s * u) - a * (n * d - r * u) + l * (n * s - r * o));
		},
		determinant: function() {
			var e = this.val, t = e[0], n = e[1], r = e[2], i = e[3], a = e[4], o = e[5], s = e[6], c = e[7], l = e[8], u = e[9], d = e[10], f = e[11], p = e[12], m = e[13], h = e[14], g = e[15], _ = t * o - n * a, v = t * s - r * a, y = t * c - i * a, b = n * s - r * o, x = n * c - i * o, S = r * c - i * s, C = l * m - u * p, w = l * h - d * p, T = l * g - f * p, E = u * h - d * m, D = u * g - f * m;
			return _ * (d * g - f * h) - v * D + y * E + b * T - x * w + S * C;
		},
		multiply: function(e) {
			var t = this.val, n = t[0], r = t[1], i = t[2], a = t[3], o = t[4], s = t[5], c = t[6], l = t[7], u = t[8], d = t[9], f = t[10], p = t[11], m = t[12], h = t[13], g = t[14], _ = t[15], v = e.val, y = v[0], b = v[1], x = v[2], S = v[3];
			return t[0] = y * n + b * o + x * u + S * m, t[1] = y * r + b * s + x * d + S * h, t[2] = y * i + b * c + x * f + S * g, t[3] = y * a + b * l + x * p + S * _, y = v[4], b = v[5], x = v[6], S = v[7], t[4] = y * n + b * o + x * u + S * m, t[5] = y * r + b * s + x * d + S * h, t[6] = y * i + b * c + x * f + S * g, t[7] = y * a + b * l + x * p + S * _, y = v[8], b = v[9], x = v[10], S = v[11], t[8] = y * n + b * o + x * u + S * m, t[9] = y * r + b * s + x * d + S * h, t[10] = y * i + b * c + x * f + S * g, t[11] = y * a + b * l + x * p + S * _, y = v[12], b = v[13], x = v[14], S = v[15], t[12] = y * n + b * o + x * u + S * m, t[13] = y * r + b * s + x * d + S * h, t[14] = y * i + b * c + x * f + S * g, t[15] = y * a + b * l + x * p + S * _, this;
		},
		multiplyLocal: function(e) {
			var t = this.val, n = e.val;
			return this.setValues(t[0] * n[0] + t[1] * n[4] + t[2] * n[8] + t[3] * n[12], t[0] * n[1] + t[1] * n[5] + t[2] * n[9] + t[3] * n[13], t[0] * n[2] + t[1] * n[6] + t[2] * n[10] + t[3] * n[14], t[0] * n[3] + t[1] * n[7] + t[2] * n[11] + t[3] * n[15], t[4] * n[0] + t[5] * n[4] + t[6] * n[8] + t[7] * n[12], t[4] * n[1] + t[5] * n[5] + t[6] * n[9] + t[7] * n[13], t[4] * n[2] + t[5] * n[6] + t[6] * n[10] + t[7] * n[14], t[4] * n[3] + t[5] * n[7] + t[6] * n[11] + t[7] * n[15], t[8] * n[0] + t[9] * n[4] + t[10] * n[8] + t[11] * n[12], t[8] * n[1] + t[9] * n[5] + t[10] * n[9] + t[11] * n[13], t[8] * n[2] + t[9] * n[6] + t[10] * n[10] + t[11] * n[14], t[8] * n[3] + t[9] * n[7] + t[10] * n[11] + t[11] * n[15], t[12] * n[0] + t[13] * n[4] + t[14] * n[8] + t[15] * n[12], t[12] * n[1] + t[13] * n[5] + t[14] * n[9] + t[15] * n[13], t[12] * n[2] + t[13] * n[6] + t[14] * n[10] + t[15] * n[14], t[12] * n[3] + t[13] * n[7] + t[14] * n[11] + t[15] * n[15]);
		},
		premultiply: function(e) {
			return this.multiplyMatrices(e, this);
		},
		multiplyMatrices: function(e, t) {
			var n = e.val, r = t.val, i = n[0], a = n[4], o = n[8], s = n[12], c = n[1], l = n[5], u = n[9], d = n[13], f = n[2], p = n[6], m = n[10], h = n[14], g = n[3], _ = n[7], v = n[11], y = n[15], b = r[0], x = r[4], S = r[8], C = r[12], w = r[1], T = r[5], E = r[9], D = r[13], O = r[2], k = r[6], A = r[10], j = r[14], M = r[3], N = r[7], P = r[11], F = r[15];
			return this.setValues(i * b + a * w + o * O + s * M, c * b + l * w + u * O + d * M, f * b + p * w + m * O + h * M, g * b + _ * w + v * O + y * M, i * x + a * T + o * k + s * N, c * x + l * T + u * k + d * N, f * x + p * T + m * k + h * N, g * x + _ * T + v * k + y * N, i * S + a * E + o * A + s * P, c * S + l * E + u * A + d * P, f * S + p * E + m * A + h * P, g * S + _ * E + v * A + y * P, i * C + a * D + o * j + s * F, c * C + l * D + u * j + d * F, f * C + p * D + m * j + h * F, g * C + _ * D + v * j + y * F);
		},
		translate: function(e) {
			return this.translateXYZ(e.x, e.y, e.z);
		},
		translateXYZ: function(e, t, n) {
			var r = this.val;
			return r[12] = r[0] * e + r[4] * t + r[8] * n + r[12], r[13] = r[1] * e + r[5] * t + r[9] * n + r[13], r[14] = r[2] * e + r[6] * t + r[10] * n + r[14], r[15] = r[3] * e + r[7] * t + r[11] * n + r[15], this;
		},
		scale: function(e) {
			return this.scaleXYZ(e.x, e.y, e.z);
		},
		scaleXYZ: function(e, t, n) {
			var r = this.val;
			return r[0] *= e, r[1] *= e, r[2] *= e, r[3] *= e, r[4] *= t, r[5] *= t, r[6] *= t, r[7] *= t, r[8] *= n, r[9] *= n, r[10] *= n, r[11] *= n, this;
		},
		makeRotationAxis: function(e, t) {
			var n = Math.cos(t), r = Math.sin(t), i = 1 - n, a = e.x, o = e.y, s = e.z, c = i * a, l = i * o;
			return this.setValues(c * a + n, c * o - r * s, c * s + r * o, 0, c * o + r * s, l * o + n, l * s - r * a, 0, c * s - r * o, l * s + r * a, i * s * s + n, 0, 0, 0, 0, 1);
		},
		rotate: function(e, t) {
			var n = this.val, r = t.x, a = t.y, o = t.z, s = Math.sqrt(r * r + a * a + o * o);
			if (Math.abs(s) < i) return this;
			s = 1 / s, r *= s, a *= s, o *= s;
			var c = Math.sin(e), l = Math.cos(e), u = 1 - l, d = n[0], f = n[1], p = n[2], m = n[3], h = n[4], g = n[5], _ = n[6], v = n[7], y = n[8], b = n[9], x = n[10], S = n[11], C = n[12], w = n[13], T = n[14], E = n[15], D = r * r * u + l, O = a * r * u + o * c, k = o * r * u - a * c, A = r * a * u - o * c, j = a * a * u + l, M = o * a * u + r * c, N = r * o * u + a * c, P = a * o * u - r * c, F = o * o * u + l;
			return this.setValues(d * D + h * O + y * k, f * D + g * O + b * k, p * D + _ * O + x * k, m * D + v * O + S * k, d * A + h * j + y * M, f * A + g * j + b * M, p * A + _ * j + x * M, m * A + v * j + S * M, d * N + h * P + y * F, f * N + g * P + b * F, p * N + _ * P + x * F, m * N + v * P + S * F, C, w, T, E);
		},
		rotateX: function(e) {
			var t = this.val, n = Math.sin(e), r = Math.cos(e), i = t[4], a = t[5], o = t[6], s = t[7], c = t[8], l = t[9], u = t[10], d = t[11];
			return t[4] = i * r + c * n, t[5] = a * r + l * n, t[6] = o * r + u * n, t[7] = s * r + d * n, t[8] = c * r - i * n, t[9] = l * r - a * n, t[10] = u * r - o * n, t[11] = d * r - s * n, this;
		},
		rotateY: function(e) {
			var t = this.val, n = Math.sin(e), r = Math.cos(e), i = t[0], a = t[1], o = t[2], s = t[3], c = t[8], l = t[9], u = t[10], d = t[11];
			return t[0] = i * r - c * n, t[1] = a * r - l * n, t[2] = o * r - u * n, t[3] = s * r - d * n, t[8] = i * n + c * r, t[9] = a * n + l * r, t[10] = o * n + u * r, t[11] = s * n + d * r, this;
		},
		rotateZ: function(e) {
			var t = this.val, n = Math.sin(e), r = Math.cos(e), i = t[0], a = t[1], o = t[2], s = t[3], c = t[4], l = t[5], u = t[6], d = t[7];
			return t[0] = i * r + c * n, t[1] = a * r + l * n, t[2] = o * r + u * n, t[3] = s * r + d * n, t[4] = c * r - i * n, t[5] = l * r - a * n, t[6] = u * r - o * n, t[7] = d * r - s * n, this;
		},
		fromRotationTranslation: function(e, t) {
			var n = e.x, r = e.y, i = e.z, a = e.w, o = n + n, s = r + r, c = i + i, l = n * o, u = n * s, d = n * c, f = r * s, p = r * c, m = i * c, h = a * o, g = a * s, _ = a * c;
			return this.setValues(1 - (f + m), u + _, d - g, 0, u - _, 1 - (l + m), p + h, 0, d + g, p - h, 1 - (l + f), 0, t.x, t.y, t.z, 1);
		},
		fromQuat: function(e) {
			var t = e.x, n = e.y, r = e.z, i = e.w, a = t + t, o = n + n, s = r + r, c = t * a, l = t * o, u = t * s, d = n * o, f = n * s, p = r * s, m = i * a, h = i * o, g = i * s;
			return this.setValues(1 - (d + p), l + g, u - h, 0, l - g, 1 - (c + p), f + m, 0, u + h, f - m, 1 - (c + d), 0, 0, 0, 0, 1);
		},
		frustum: function(e, t, n, r, i, a) {
			var o = 1 / (t - e), s = 1 / (r - n), c = 1 / (i - a);
			return this.setValues(i * 2 * o, 0, 0, 0, 0, i * 2 * s, 0, 0, (t + e) * o, (r + n) * s, (a + i) * c, -1, 0, 0, a * i * 2 * c, 0);
		},
		perspective: function(e, t, n, r) {
			var i = 1 / Math.tan(e / 2), a = 1 / (n - r);
			return this.setValues(i / t, 0, 0, 0, 0, i, 0, 0, 0, 0, (r + n) * a, -1, 0, 0, 2 * r * n * a, 0);
		},
		perspectiveLH: function(e, t, n, r) {
			return this.setValues(2 * n / e, 0, 0, 0, 0, 2 * n / t, 0, 0, 0, 0, -r / (n - r), 1, 0, 0, n * r / (n - r), 0);
		},
		ortho: function(e, t, n, r, i, a) {
			var o = e - t, s = n - r, c = i - a;
			return o = o === 0 ? o : 1 / o, s = s === 0 ? s : 1 / s, c = c === 0 ? c : 1 / c, this.setValues(-2 * o, 0, 0, 0, 0, -2 * s, 0, 0, 0, 0, 2 * c, 0, (e + t) * o, (r + n) * s, (a + i) * c, 1);
		},
		lookAtRH: function(e, t, n) {
			var r = this.val;
			return d.subVectors(e, t), d.lengthSq() === 0 && (d.z = 1), d.normalize(), l.crossVectors(n, d), l.lengthSq() === 0 && (Math.abs(n.z) === 1 ? d.x += 1e-4 : d.z += 1e-4, d.normalize(), l.crossVectors(n, d)), l.normalize(), u.crossVectors(d, l), r[0] = l.x, r[1] = l.y, r[2] = l.z, r[4] = u.x, r[5] = u.y, r[6] = u.z, r[8] = d.x, r[9] = d.y, r[10] = d.z, this;
		},
		lookAt: function(e, t, n) {
			var r = e.x, a = e.y, o = e.z, s = n.x, c = n.y, l = n.z, u = t.x, d = t.y, f = t.z;
			if (Math.abs(r - u) < i && Math.abs(a - d) < i && Math.abs(o - f) < i) return this.identity();
			var p = r - u, m = a - d, h = o - f, g = 1 / Math.sqrt(p * p + m * m + h * h);
			p *= g, m *= g, h *= g;
			var _ = c * h - l * m, v = l * p - s * h, y = s * m - c * p;
			g = Math.sqrt(_ * _ + v * v + y * y), g ? (g = 1 / g, _ *= g, v *= g, y *= g) : (_ = 0, v = 0, y = 0);
			var b = m * y - h * v, x = h * _ - p * y, S = p * v - m * _;
			return g = Math.sqrt(b * b + x * x + S * S), g ? (g = 1 / g, b *= g, x *= g, S *= g) : (b = 0, x = 0, S = 0), this.setValues(_, b, p, 0, v, x, m, 0, y, S, h, 0, -(_ * r + v * a + y * o), -(b * r + x * a + S * o), -(p * r + m * a + h * o), 1);
		},
		yawPitchRoll: function(e, t, n) {
			this.zero(), o.zero(), s.zero();
			var r = this.val, i = o.val, a = s.val, c = Math.sin(n), l = Math.cos(n);
			return r[10] = 1, r[15] = 1, r[0] = l, r[1] = c, r[4] = -c, r[5] = l, c = Math.sin(t), l = Math.cos(t), i[0] = 1, i[15] = 1, i[5] = l, i[10] = l, i[9] = -c, i[6] = c, c = Math.sin(e), l = Math.cos(e), a[5] = 1, a[15] = 1, a[0] = l, a[2] = -c, a[8] = c, a[10] = l, this.multiplyLocal(o), this.multiplyLocal(s), this;
		},
		setWorldMatrix: function(e, t, n, r, i) {
			return this.yawPitchRoll(e.y, e.x, e.z), o.scaling(n.x, n.y, n.z), s.xyz(t.x, t.y, t.z), this.multiplyLocal(o), this.multiplyLocal(s), r && this.multiplyLocal(r), i && this.multiplyLocal(i), this;
		},
		multiplyToMat4: function(e, t) {
			var n = this.val, r = e.val, i = n[0], a = n[1], o = n[2], s = n[3], c = n[4], l = n[5], u = n[6], d = n[7], f = n[8], p = n[9], m = n[10], h = n[11], g = n[12], _ = n[13], v = n[14], y = n[15], b = r[0], x = r[1], S = r[2], C = r[3], w = r[4], T = r[5], E = r[6], D = r[7], O = r[8], k = r[9], A = r[10], j = r[11], M = r[12], N = r[13], P = r[14], F = r[15];
			return t.setValues(b * i + x * c + S * f + C * g, x * a + x * l + S * p + C * _, S * o + x * u + S * m + C * v, C * s + x * d + S * h + C * y, w * i + T * c + E * f + D * g, w * a + T * l + E * p + D * _, w * o + T * u + E * m + D * v, w * s + T * d + E * h + D * y, O * i + k * c + A * f + j * g, O * a + k * l + A * p + j * _, O * o + k * u + A * m + j * v, O * s + k * d + A * h + j * y, M * i + N * c + P * f + F * g, M * a + N * l + P * p + F * _, M * o + N * u + P * m + F * v, M * s + N * d + P * h + F * y);
		},
		fromRotationXYTranslation: function(e, t, n) {
			var r = t.x, i = t.y, a = t.z, o = Math.sin(e.x), s = Math.cos(e.x), c = Math.sin(e.y), l = Math.cos(e.y), u = r, d = i, f = a, p = -o, m = 0 - p * c, h = 0 - s * c, g = p * l, _ = s * l;
			return n || (u = l * r + c * a, d = m * r + s * i + g * a, f = h * r + o * i + _ * a), this.setValues(l, m, h, 0, 0, s, o, 0, c, g, _, 0, u, d, f, 1);
		},
		getMaxScaleOnAxis: function() {
			var e = this.val, t = e[0] * e[0] + e[1] * e[1] + e[2] * e[2], n = e[4] * e[4] + e[5] * e[5] + e[6] * e[6], r = e[8] * e[8] + e[9] * e[9] + e[10] * e[10];
			return Math.sqrt(Math.max(t, n, r));
		}
	}), o = new a(), s = new a(), l = new r(), u = new r(), d = new r();
	t.exports = a;
})), Ua = /* @__PURE__ */ e(((e, t) => {
	var n = s(), r = c(), i = Ha(), a = X(), o = new i(), l = new r({
		initialize: function e(t, n, r, i) {
			t === void 0 && (t = 0), n === void 0 && (n = 0), r === void 0 && (r = 0), i === void 0 && (i = e.DefaultOrder), this._x = t, this._y = n, this._z = r, this._order = i, this.onChangeCallback = a;
		},
		x: {
			get: function() {
				return this._x;
			},
			set: function(e) {
				this._x = e, this.onChangeCallback(this);
			}
		},
		y: {
			get: function() {
				return this._y;
			},
			set: function(e) {
				this._y = e, this.onChangeCallback(this);
			}
		},
		z: {
			get: function() {
				return this._z;
			},
			set: function(e) {
				this._z = e, this.onChangeCallback(this);
			}
		},
		order: {
			get: function() {
				return this._order;
			},
			set: function(e) {
				this._order = e, this.onChangeCallback(this);
			}
		},
		set: function(e, t, n, r) {
			return r === void 0 && (r = this._order), this._x = e, this._y = t, this._z = n, this._order = r, this.onChangeCallback(this), this;
		},
		copy: function(e) {
			return this.set(e.x, e.y, e.z, e.order);
		},
		setFromQuaternion: function(e, t, n) {
			return t === void 0 && (t = this._order), n === void 0 && (n = !1), o.fromQuat(e), this.setFromRotationMatrix(o, t, n);
		},
		setFromRotationMatrix: function(e, t, r) {
			t === void 0 && (t = this._order), r === void 0 && (r = !1);
			var i = e.val, a = i[0], o = i[4], s = i[8], c = i[1], l = i[5], u = i[9], d = i[2], f = i[6], p = i[10], m = 0, h = 0, g = 0, _ = .99999;
			switch (t) {
				case "XYZ":
					h = Math.asin(n(s, -1, 1)), Math.abs(s) < _ ? (m = Math.atan2(-u, p), g = Math.atan2(-o, a)) : m = Math.atan2(f, l);
					break;
				case "YXZ":
					m = Math.asin(-n(u, -1, 1)), Math.abs(u) < _ ? (h = Math.atan2(s, p), g = Math.atan2(c, l)) : h = Math.atan2(-d, a);
					break;
				case "ZXY":
					m = Math.asin(n(f, -1, 1)), Math.abs(f) < _ ? (h = Math.atan2(-d, p), g = Math.atan2(-o, l)) : g = Math.atan2(c, a);
					break;
				case "ZYX":
					h = Math.asin(-n(d, -1, 1)), Math.abs(d) < _ ? (m = Math.atan2(f, p), g = Math.atan2(c, a)) : g = Math.atan2(-o, l);
					break;
				case "YZX":
					g = Math.asin(n(c, -1, 1)), Math.abs(c) < _ ? (m = Math.atan2(-u, l), h = Math.atan2(-d, a)) : h = Math.atan2(s, p);
					break;
				case "XZY": g = Math.asin(-n(o, -1, 1)), Math.abs(o) < _ ? (m = Math.atan2(f, l), h = Math.atan2(s, a)) : m = Math.atan2(-u, p);
			}
			return this._x = m, this._y = h, this._z = g, this._order = t, r && this.onChangeCallback(this), this;
		}
	});
	l.RotationOrders = [
		"XYZ",
		"YXZ",
		"ZXY",
		"ZYX",
		"YZX",
		"XZY"
	], l.DefaultOrder = "XYZ", t.exports = l;
})), Wa = /* @__PURE__ */ e(((e, t) => {
	t.exports = function(e, t, n) {
		t === void 0 && (t = 0), n === void 0 && (n = 10);
		var r = n ** +-t;
		return Math.floor(e * r) / r;
	};
})), Ga = /* @__PURE__ */ e(((e, t) => {
	var n = s();
	t.exports = function(e, t, r) {
		return e = n(e, 0, 1), (r - t) * e + t;
	};
})), Ka = /* @__PURE__ */ e(((e, t) => {
	t.exports = function(e, t) {
		return e / t / 1e3;
	};
})), qa = /* @__PURE__ */ e(((e, t) => {
	t.exports = function(e) {
		return e == parseFloat(e) ? !(e % 2) : void 0;
	};
})), Ja = /* @__PURE__ */ e(((e, t) => {
	t.exports = function(e) {
		return e === parseFloat(e) ? !(e % 2) : void 0;
	};
})), Ya = /* @__PURE__ */ e(((e, t) => {
	t.exports = function(e, t, n) {
		return n === void 0 && (n = 0), e.clone().lerp(t, n);
	};
})), Xa = /* @__PURE__ */ e(((e, t) => {
	t.exports = function(e, t, n) {
		return Math.min(e + t, n);
	};
})), Za = /* @__PURE__ */ e(((e, t) => {
	t.exports = function(e) {
		var t = e.length;
		if (t === 0) return 0;
		e.sort(function(e, t) {
			return e - t;
		});
		var n = Math.floor(t / 2);
		return t % 2 == 0 ? (e[n] + e[n - 1]) / 2 : e[n];
	};
})), Qa = /* @__PURE__ */ e(((e, t) => {
	t.exports = function(e, t, n) {
		return Math.max(e - t, n);
	};
})), $a = /* @__PURE__ */ e(((e, t) => {
	t.exports = function(e, t, n, r) {
		n === void 0 && (n = t + 1);
		var i = (e - t) / (n - t);
		return i > 1 ? r === void 0 ? i = 1 : (i = (r - e) / (r - n), i < 0 && (i = 0)) : i < 0 && (i = 0), i;
	};
})), eo = /* @__PURE__ */ e(((e, t) => {
	var n = H();
	t.exports = function(e) {
		return e * n.RAD_TO_DEG;
	};
})), to = /* @__PURE__ */ e(((e, t) => {
	t.exports = function(e, t) {
		t === void 0 && (t = 1);
		var n = Math.random() * 2 * Math.PI;
		return e.x = Math.cos(n) * t, e.y = Math.sin(n) * t, e;
	};
})), no = /* @__PURE__ */ e(((e, t) => {
	t.exports = function(e, t) {
		t === void 0 && (t = 1);
		var n = Math.random() * 2 * Math.PI, r = Math.random() * 2 - 1, i = Math.sqrt(1 - r * r) * t;
		return e.x = Math.cos(n) * i, e.y = Math.sin(n) * i, e.z = r * t, e;
	};
})), ro = /* @__PURE__ */ e(((e, t) => {
	t.exports = function(e, t) {
		return t === void 0 && (t = 1), e.x = (Math.random() * 2 - 1) * t, e.y = (Math.random() * 2 - 1) * t, e.z = (Math.random() * 2 - 1) * t, e.w = (Math.random() * 2 - 1) * t, e;
	};
})), io = /* @__PURE__ */ e(((e, t) => {
	t.exports = function(e, t) {
		var n = e.x, r = e.y;
		return e.x = n * Math.cos(t) - r * Math.sin(t), e.y = n * Math.sin(t) + r * Math.cos(t), e;
	};
})), ao = /* @__PURE__ */ e(((e, t) => {
	t.exports = function(e, t, n, r, i) {
		var a = r + Math.atan2(e.y - n, e.x - t);
		return e.x = t + i * Math.cos(a), e.y = n + i * Math.sin(a), e;
	};
})), oo = /* @__PURE__ */ e(((e, t) => {
	t.exports = function(e, t, n, r, i) {
		return e.x = t + i * Math.cos(r), e.y = n + i * Math.sin(r), e;
	};
})), so = /* @__PURE__ */ e(((e, t) => {
	t.exports = function(e, t, n) {
		t === void 0 && (t = 0), n === void 0 && (n = 10);
		var r = n ** +-t;
		return Math.round(e * r) / r;
	};
})), co = /* @__PURE__ */ e(((e, t) => {
	t.exports = function(e, t, n, r) {
		t === void 0 && (t = 1), n === void 0 && (n = 1), r === void 0 && (r = 1), r *= Math.PI / e;
		for (var i = [], a = [], o = 0; o < e; o++) n -= t * r, t += n * r, i[o] = n, a[o] = t;
		return {
			sin: a,
			cos: i,
			length: e
		};
	};
})), lo = /* @__PURE__ */ e(((e, t) => {
	var n = K();
	t.exports = function(e, t, r, i) {
		i === void 0 && (i = new n());
		var a = 0, o = 0, s = t * r;
		return e > 0 && e <= s && (e > t - 1 ? (o = Math.floor(e / t), a = e - o * t) : a = e), i.set(a, o);
	};
})), uo = /* @__PURE__ */ e(((e, t) => {
	t.exports = function(e, t, n) {
		return Math.abs(e - t) <= n;
	};
})), fo = /* @__PURE__ */ e(((e, t) => {
	var n = new (c())({
		initialize: function(e, t, n, r) {
			this.x = 0, this.y = 0, this.z = 0, this.w = 0, typeof e == "object" ? (this.x = e.x || 0, this.y = e.y || 0, this.z = e.z || 0, this.w = e.w || 0) : (this.x = e || 0, this.y = t || 0, this.z = n || 0, this.w = r || 0);
		},
		clone: function() {
			return new n(this.x, this.y, this.z, this.w);
		},
		copy: function(e) {
			return this.x = e.x, this.y = e.y, this.z = e.z || 0, this.w = e.w || 0, this;
		},
		equals: function(e) {
			return this.x === e.x && this.y === e.y && this.z === e.z && this.w === e.w;
		},
		set: function(e, t, n, r) {
			return typeof e == "object" ? (this.x = e.x || 0, this.y = e.y || 0, this.z = e.z || 0, this.w = e.w || 0) : (this.x = e || 0, this.y = t || 0, this.z = n || 0, this.w = r || 0), this;
		},
		add: function(e) {
			return this.x += e.x, this.y += e.y, this.z += e.z || 0, this.w += e.w || 0, this;
		},
		subtract: function(e) {
			return this.x -= e.x, this.y -= e.y, this.z -= e.z || 0, this.w -= e.w || 0, this;
		},
		scale: function(e) {
			return this.x *= e, this.y *= e, this.z *= e, this.w *= e, this;
		},
		length: function() {
			var e = this.x, t = this.y, n = this.z, r = this.w;
			return Math.sqrt(e * e + t * t + n * n + r * r);
		},
		lengthSq: function() {
			var e = this.x, t = this.y, n = this.z, r = this.w;
			return e * e + t * t + n * n + r * r;
		},
		normalize: function() {
			var e = this.x, t = this.y, n = this.z, r = this.w, i = e * e + t * t + n * n + r * r;
			return i > 0 && (i = 1 / Math.sqrt(i), this.x = e * i, this.y = t * i, this.z = n * i, this.w = r * i), this;
		},
		dot: function(e) {
			return this.x * e.x + this.y * e.y + this.z * e.z + this.w * e.w;
		},
		lerp: function(e, t) {
			t === void 0 && (t = 0);
			var n = this.x, r = this.y, i = this.z, a = this.w;
			return this.x = n + t * (e.x - n), this.y = r + t * (e.y - r), this.z = i + t * (e.z - i), this.w = a + t * (e.w - a), this;
		},
		multiply: function(e) {
			return this.x *= e.x, this.y *= e.y, this.z *= e.z || 1, this.w *= e.w || 1, this;
		},
		divide: function(e) {
			return this.x /= e.x, this.y /= e.y, this.z /= e.z || 1, this.w /= e.w || 1, this;
		},
		distance: function(e) {
			var t = e.x - this.x, n = e.y - this.y, r = e.z - this.z || 0, i = e.w - this.w || 0;
			return Math.sqrt(t * t + n * n + r * r + i * i);
		},
		distanceSq: function(e) {
			var t = e.x - this.x, n = e.y - this.y, r = e.z - this.z || 0, i = e.w - this.w || 0;
			return t * t + n * n + r * r + i * i;
		},
		negate: function() {
			return this.x = -this.x, this.y = -this.y, this.z = -this.z, this.w = -this.w, this;
		},
		transformMat4: function(e) {
			var t = this.x, n = this.y, r = this.z, i = this.w, a = e.val;
			return this.x = a[0] * t + a[4] * n + a[8] * r + a[12] * i, this.y = a[1] * t + a[5] * n + a[9] * r + a[13] * i, this.z = a[2] * t + a[6] * n + a[10] * r + a[14] * i, this.w = a[3] * t + a[7] * n + a[11] * r + a[15] * i, this;
		},
		transformQuat: function(e) {
			var t = this.x, n = this.y, r = this.z, i = e.x, a = e.y, o = e.z, s = e.w, c = s * t + a * r - o * n, l = s * n + o * t - i * r, u = s * r + i * n - a * t, d = -i * t - a * n - o * r;
			return this.x = c * s + d * -i + l * -o - u * -a, this.y = l * s + d * -a + u * -i - c * -o, this.z = u * s + d * -o + c * -a - l * -i, this;
		},
		reset: function() {
			return this.x = 0, this.y = 0, this.z = 0, this.w = 0, this;
		}
	});
	n.prototype.sub = n.prototype.subtract, n.prototype.mul = n.prototype.multiply, n.prototype.div = n.prototype.divide, n.prototype.dist = n.prototype.distance, n.prototype.distSq = n.prototype.distanceSq, n.prototype.len = n.prototype.length, n.prototype.lenSq = n.prototype.lengthSq, t.exports = n;
})), po = /* @__PURE__ */ e(((e, t) => {
	var n = new (c())({
		initialize: function(e) {
			this.val = /* @__PURE__ */ new Float32Array(9), e ? this.copy(e) : this.identity();
		},
		clone: function() {
			return new n(this);
		},
		set: function(e) {
			return this.copy(e);
		},
		copy: function(e) {
			var t = this.val, n = e.val;
			return t[0] = n[0], t[1] = n[1], t[2] = n[2], t[3] = n[3], t[4] = n[4], t[5] = n[5], t[6] = n[6], t[7] = n[7], t[8] = n[8], this;
		},
		fromMat4: function(e) {
			var t = e.val, n = this.val;
			return n[0] = t[0], n[1] = t[1], n[2] = t[2], n[3] = t[4], n[4] = t[5], n[5] = t[6], n[6] = t[8], n[7] = t[9], n[8] = t[10], this;
		},
		fromArray: function(e) {
			var t = this.val;
			return t[0] = e[0], t[1] = e[1], t[2] = e[2], t[3] = e[3], t[4] = e[4], t[5] = e[5], t[6] = e[6], t[7] = e[7], t[8] = e[8], this;
		},
		identity: function() {
			var e = this.val;
			return e[0] = 1, e[1] = 0, e[2] = 0, e[3] = 0, e[4] = 1, e[5] = 0, e[6] = 0, e[7] = 0, e[8] = 1, this;
		},
		transpose: function() {
			var e = this.val, t = e[1], n = e[2], r = e[5];
			return e[1] = e[3], e[2] = e[6], e[3] = t, e[5] = e[7], e[6] = n, e[7] = r, this;
		},
		invert: function() {
			var e = this.val, t = e[0], n = e[1], r = e[2], i = e[3], a = e[4], o = e[5], s = e[6], c = e[7], l = e[8], u = l * a - o * c, d = -l * i + o * s, f = c * i - a * s, p = t * u + n * d + r * f;
			return p ? (p = 1 / p, e[0] = u * p, e[1] = (-l * n + r * c) * p, e[2] = (o * n - r * a) * p, e[3] = d * p, e[4] = (l * t - r * s) * p, e[5] = (-o * t + r * i) * p, e[6] = f * p, e[7] = (-c * t + n * s) * p, e[8] = (a * t - n * i) * p, this) : null;
		},
		adjoint: function() {
			var e = this.val, t = e[0], n = e[1], r = e[2], i = e[3], a = e[4], o = e[5], s = e[6], c = e[7], l = e[8];
			return e[0] = a * l - o * c, e[1] = r * c - n * l, e[2] = n * o - r * a, e[3] = o * s - i * l, e[4] = t * l - r * s, e[5] = r * i - t * o, e[6] = i * c - a * s, e[7] = n * s - t * c, e[8] = t * a - n * i, this;
		},
		determinant: function() {
			var e = this.val, t = e[0], n = e[1], r = e[2], i = e[3], a = e[4], o = e[5], s = e[6], c = e[7], l = e[8];
			return t * (l * a - o * c) + n * (-l * i + o * s) + r * (c * i - a * s);
		},
		multiply: function(e) {
			var t = this.val, n = t[0], r = t[1], i = t[2], a = t[3], o = t[4], s = t[5], c = t[6], l = t[7], u = t[8], d = e.val, f = d[0], p = d[1], m = d[2], h = d[3], g = d[4], _ = d[5], v = d[6], y = d[7], b = d[8];
			return t[0] = f * n + p * a + m * c, t[1] = f * r + p * o + m * l, t[2] = f * i + p * s + m * u, t[3] = h * n + g * a + _ * c, t[4] = h * r + g * o + _ * l, t[5] = h * i + g * s + _ * u, t[6] = v * n + y * a + b * c, t[7] = v * r + y * o + b * l, t[8] = v * i + y * s + b * u, this;
		},
		translate: function(e) {
			var t = this.val, n = e.x, r = e.y;
			return t[6] = n * t[0] + r * t[3] + t[6], t[7] = n * t[1] + r * t[4] + t[7], t[8] = n * t[2] + r * t[5] + t[8], this;
		},
		rotate: function(e) {
			var t = this.val, n = t[0], r = t[1], i = t[2], a = t[3], o = t[4], s = t[5], c = Math.sin(e), l = Math.cos(e);
			return t[0] = l * n + c * a, t[1] = l * r + c * o, t[2] = l * i + c * s, t[3] = l * a - c * n, t[4] = l * o - c * r, t[5] = l * s - c * i, this;
		},
		scale: function(e) {
			var t = this.val, n = e.x, r = e.y;
			return t[0] = n * t[0], t[1] = n * t[1], t[2] = n * t[2], t[3] = r * t[3], t[4] = r * t[4], t[5] = r * t[5], this;
		},
		fromQuat: function(e) {
			var t = e.x, n = e.y, r = e.z, i = e.w, a = t + t, o = n + n, s = r + r, c = t * a, l = t * o, u = t * s, d = n * o, f = n * s, p = r * s, m = i * a, h = i * o, g = i * s, _ = this.val;
			return _[0] = 1 - (d + p), _[3] = l + g, _[6] = u - h, _[1] = l - g, _[4] = 1 - (c + p), _[7] = f + m, _[2] = u + h, _[5] = f - m, _[8] = 1 - (c + d), this;
		},
		normalFromMat4: function(e) {
			var t = e.val, n = this.val, r = t[0], i = t[1], a = t[2], o = t[3], s = t[4], c = t[5], l = t[6], u = t[7], d = t[8], f = t[9], p = t[10], m = t[11], h = t[12], g = t[13], _ = t[14], v = t[15], y = r * c - i * s, b = r * l - a * s, x = r * u - o * s, S = i * l - a * c, C = i * u - o * c, w = a * u - o * l, T = d * g - f * h, E = d * _ - p * h, D = d * v - m * h, O = f * _ - p * g, k = f * v - m * g, A = p * v - m * _, j = y * A - b * k + x * O + S * D - C * E + w * T;
			return j ? (j = 1 / j, n[0] = (c * A - l * k + u * O) * j, n[1] = (l * D - s * A - u * E) * j, n[2] = (s * k - c * D + u * T) * j, n[3] = (a * k - i * A - o * O) * j, n[4] = (r * A - a * D + o * E) * j, n[5] = (i * D - r * k - o * T) * j, n[6] = (g * w - _ * C + v * S) * j, n[7] = (_ * x - h * w - v * b) * j, n[8] = (h * C - g * x + v * y) * j, this) : null;
		}
	});
	t.exports = n;
})), mo = /* @__PURE__ */ e(((e, t) => {
	var n = c(), r = po(), i = X(), a = Va(), o = 1e-6, s = new Int8Array([
		1,
		2,
		0
	]), l = new Float32Array([
		0,
		0,
		0
	]), u = new a(1, 0, 0), d = new a(0, 1, 0), f = new a(), p = new r();
	t.exports = new n({
		initialize: function(e, t, n, r) {
			this.onChangeCallback = i, this.set(e, t, n, r);
		},
		x: {
			get: function() {
				return this._x;
			},
			set: function(e) {
				this._x = e, this.onChangeCallback(this);
			}
		},
		y: {
			get: function() {
				return this._y;
			},
			set: function(e) {
				this._y = e, this.onChangeCallback(this);
			}
		},
		z: {
			get: function() {
				return this._z;
			},
			set: function(e) {
				this._z = e, this.onChangeCallback(this);
			}
		},
		w: {
			get: function() {
				return this._w;
			},
			set: function(e) {
				this._w = e, this.onChangeCallback(this);
			}
		},
		copy: function(e) {
			return this.set(e);
		},
		set: function(e, t, n, r, i) {
			return i === void 0 && (i = !0), typeof e == "object" ? (this._x = e.x || 0, this._y = e.y || 0, this._z = e.z || 0, this._w = e.w || 0) : (this._x = e || 0, this._y = t || 0, this._z = n || 0, this._w = r || 0), i && this.onChangeCallback(this), this;
		},
		add: function(e) {
			return this._x += e.x, this._y += e.y, this._z += e.z, this._w += e.w, this.onChangeCallback(this), this;
		},
		subtract: function(e) {
			return this._x -= e.x, this._y -= e.y, this._z -= e.z, this._w -= e.w, this.onChangeCallback(this), this;
		},
		scale: function(e) {
			return this._x *= e, this._y *= e, this._z *= e, this._w *= e, this.onChangeCallback(this), this;
		},
		length: function() {
			var e = this.x, t = this.y, n = this.z, r = this.w;
			return Math.sqrt(e * e + t * t + n * n + r * r);
		},
		lengthSq: function() {
			var e = this.x, t = this.y, n = this.z, r = this.w;
			return e * e + t * t + n * n + r * r;
		},
		normalize: function() {
			var e = this.x, t = this.y, n = this.z, r = this.w, i = e * e + t * t + n * n + r * r;
			return i > 0 && (i = 1 / Math.sqrt(i), this._x = e * i, this._y = t * i, this._z = n * i, this._w = r * i), this.onChangeCallback(this), this;
		},
		dot: function(e) {
			return this.x * e.x + this.y * e.y + this.z * e.z + this.w * e.w;
		},
		lerp: function(e, t) {
			t === void 0 && (t = 0);
			var n = this.x, r = this.y, i = this.z, a = this.w;
			return this.set(n + t * (e.x - n), r + t * (e.y - r), i + t * (e.z - i), a + t * (e.w - a));
		},
		rotationTo: function(e, t) {
			var n = e.x * t.x + e.y * t.y + e.z * t.z;
			return n < -.999999 ? (f.copy(u).cross(e).length() < o && f.copy(d).cross(e), f.normalize(), this.setAxisAngle(f, Math.PI)) : n > .999999 ? this.set(0, 0, 0, 1) : (f.copy(e).cross(t), this._x = f.x, this._y = f.y, this._z = f.z, this._w = 1 + n, this.normalize());
		},
		setAxes: function(e, t, n) {
			var r = p.val;
			return r[0] = t.x, r[3] = t.y, r[6] = t.z, r[1] = n.x, r[4] = n.y, r[7] = n.z, r[2] = -e.x, r[5] = -e.y, r[8] = -e.z, this.fromMat3(p).normalize();
		},
		identity: function() {
			return this.set(0, 0, 0, 1);
		},
		setAxisAngle: function(e, t) {
			t *= .5;
			var n = Math.sin(t);
			return this.set(n * e.x, n * e.y, n * e.z, Math.cos(t));
		},
		multiply: function(e) {
			var t = this.x, n = this.y, r = this.z, i = this.w, a = e.x, o = e.y, s = e.z, c = e.w;
			return this.set(t * c + i * a + n * s - r * o, n * c + i * o + r * a - t * s, r * c + i * s + t * o - n * a, i * c - t * a - n * o - r * s);
		},
		slerp: function(e, t) {
			var n = this.x, r = this.y, i = this.z, a = this.w, s = e.x, c = e.y, l = e.z, u = e.w, d = n * s + r * c + i * l + a * u;
			d < 0 && (d = -d, s = -s, c = -c, l = -l, u = -u);
			var f = 1 - t, p = t;
			if (1 - d > o) {
				var m = Math.acos(d), h = Math.sin(m);
				f = Math.sin((1 - t) * m) / h, p = Math.sin(t * m) / h;
			}
			return this.set(f * n + p * s, f * r + p * c, f * i + p * l, f * a + p * u);
		},
		invert: function() {
			var e = this.x, t = this.y, n = this.z, r = this.w, i = e * e + t * t + n * n + r * r, a = i ? 1 / i : 0;
			return this.set(-e * a, -t * a, -n * a, r * a);
		},
		conjugate: function() {
			return this._x = -this.x, this._y = -this.y, this._z = -this.z, this.onChangeCallback(this), this;
		},
		rotateX: function(e) {
			e *= .5;
			var t = this.x, n = this.y, r = this.z, i = this.w, a = Math.sin(e), o = Math.cos(e);
			return this.set(t * o + i * a, n * o + r * a, r * o - n * a, i * o - t * a);
		},
		rotateY: function(e) {
			e *= .5;
			var t = this.x, n = this.y, r = this.z, i = this.w, a = Math.sin(e), o = Math.cos(e);
			return this.set(t * o - r * a, n * o + i * a, r * o + t * a, i * o - n * a);
		},
		rotateZ: function(e) {
			e *= .5;
			var t = this.x, n = this.y, r = this.z, i = this.w, a = Math.sin(e), o = Math.cos(e);
			return this.set(t * o + n * a, n * o - t * a, r * o + i * a, i * o - r * a);
		},
		calculateW: function() {
			var e = this.x, t = this.y, n = this.z;
			return this.w = -Math.sqrt(1 - e * e - t * t - n * n), this;
		},
		setFromEuler: function(e, t) {
			var n = e.x / 2, r = e.y / 2, i = e.z / 2, a = Math.cos(n), o = Math.cos(r), s = Math.cos(i), c = Math.sin(n), l = Math.sin(r), u = Math.sin(i);
			switch (e.order) {
				case "XYZ":
					this.set(c * o * s + a * l * u, a * l * s - c * o * u, a * o * u + c * l * s, a * o * s - c * l * u, t);
					break;
				case "YXZ":
					this.set(c * o * s + a * l * u, a * l * s - c * o * u, a * o * u - c * l * s, a * o * s + c * l * u, t);
					break;
				case "ZXY":
					this.set(c * o * s - a * l * u, a * l * s + c * o * u, a * o * u + c * l * s, a * o * s - c * l * u, t);
					break;
				case "ZYX":
					this.set(c * o * s - a * l * u, a * l * s + c * o * u, a * o * u - c * l * s, a * o * s + c * l * u, t);
					break;
				case "YZX":
					this.set(c * o * s + a * l * u, a * l * s + c * o * u, a * o * u - c * l * s, a * o * s - c * l * u, t);
					break;
				case "XZY": this.set(c * o * s - a * l * u, a * l * s - c * o * u, a * o * u + c * l * s, a * o * s + c * l * u, t);
			}
			return this;
		},
		setFromRotationMatrix: function(e) {
			var t = e.val, n = t[0], r = t[4], i = t[8], a = t[1], o = t[5], s = t[9], c = t[2], l = t[6], u = t[10], d = n + o + u, f;
			return d > 0 ? (f = .5 / Math.sqrt(d + 1), this.set((l - s) * f, (i - c) * f, (a - r) * f, .25 / f)) : n > o && n > u ? (f = 2 * Math.sqrt(1 + n - o - u), this.set(.25 * f, (r + a) / f, (i + c) / f, (l - s) / f)) : o > u ? (f = 2 * Math.sqrt(1 + o - n - u), this.set((r + a) / f, .25 * f, (s + l) / f, (i - c) / f)) : (f = 2 * Math.sqrt(1 + u - n - o), this.set((i + c) / f, (s + l) / f, .25 * f, (a - r) / f)), this;
		},
		fromMat3: function(e) {
			var t = e.val, n = t[0] + t[4] + t[8], r;
			if (n > 0) r = Math.sqrt(n + 1), this.w = .5 * r, r = .5 / r, this._x = (t[7] - t[5]) * r, this._y = (t[2] - t[6]) * r, this._z = (t[3] - t[1]) * r;
			else {
				var i = 0;
				t[4] > t[0] && (i = 1), t[8] > t[i * 3 + i] && (i = 2);
				var a = s[i], o = s[a];
				r = Math.sqrt(t[i * 3 + i] - t[a * 3 + a] - t[o * 3 + o] + 1), l[i] = .5 * r, r = .5 / r, l[a] = (t[a * 3 + i] + t[i * 3 + a]) * r, l[o] = (t[o * 3 + i] + t[i * 3 + o]) * r, this._x = l[0], this._y = l[1], this._z = l[2], this._w = (t[o * 3 + a] - t[a * 3 + o]) * r;
			}
			return this.onChangeCallback(this), this;
		}
	});
})), ho = /* @__PURE__ */ e(((e, t) => {
	var n = Va(), r = Ha(), i = mo(), a = new r(), o = new i(), s = new n();
	t.exports = function(e, t, n) {
		return o.setAxisAngle(t, n), a.fromRotationTranslation(o, s.set(0, 0, 0)), e.transformMat4(a);
	};
})), go = /* @__PURE__ */ e(((e, t) => {
	var n = H(), r = o(), i = {
		Angle: ta(),
		Distance: la(),
		Easing: ua(),
		Fuzzy: ha(),
		Interpolation: Oa(),
		Pow2: Ma(),
		Snap: Ia(),
		RandomDataGenerator: La(),
		Average: Ra(),
		Bernstein: _a(),
		Between: se(),
		CatmullRom: ya(),
		CeilTo: za(),
		Clamp: s(),
		DegToRad: An(),
		Difference: Ba(),
		Euler: Ua(),
		Factorial: ga(),
		FloatBetween: Yi(),
		FloorTo: Wa(),
		FromPercent: Ga(),
		GetSpeed: Ka(),
		IsEven: qa(),
		IsEvenStrict: Ja(),
		Linear: Oi(),
		LinearXY: Ya(),
		MaxAdd: Xa(),
		Median: Za(),
		MinSub: Qa(),
		Percent: $a(),
		RadToDeg: eo(),
		RandomXY: to(),
		RandomXYZ: no(),
		RandomXYZW: ro(),
		Rotate: io(),
		RotateAround: tn(),
		RotateAroundDistance: ao(),
		RotateTo: oo(),
		RoundAwayFromZero: Xe(),
		RoundTo: so(),
		SinCosTableGenerator: co(),
		SmootherStep: Ea(),
		SmoothStep: wa(),
		ToXY: lo(),
		TransformXY: Gn(),
		Within: uo(),
		Wrap: Kn(),
		Vector2: K(),
		Vector3: Va(),
		Vector4: fo(),
		Matrix3: po(),
		Matrix4: Ha(),
		Quaternion: mo(),
		RotateVec3: ho()
	};
	i = r(!1, i, n), t.exports = i;
})), _o = /* @__PURE__ */ e(((e, t) => {
	t.exports = {
		BITMAPMASK_PIPELINE: "BitmapMaskPipeline",
		LIGHT_PIPELINE: "Light2D",
		POINTLIGHT_PIPELINE: "PointLightPipeline",
		SINGLE_PIPELINE: "SinglePipeline",
		MULTI_PIPELINE: "MultiPipeline",
		ROPE_PIPELINE: "RopePipeline",
		GRAPHICS_PIPELINE: "GraphicsPipeline",
		POSTFX_PIPELINE: "PostFXPipeline",
		UTILITY_PIPELINE: "UtilityPipeline",
		MOBILE_PIPELINE: "MobilePipeline",
		FX_PIPELINE: "FxPipeline"
	};
})), vo = /* @__PURE__ */ e(((e, t) => {
	var n = c(), r = i(), o = zi(), s = yt(), l = V(), u = C(), d = a(), f = X(), p = go(), m = _o(), h = Dr();
	t.exports = new n({ initialize: function(e) {
		e === void 0 && (e = {});
		var t = [
			"#ff0000",
			"#ffff00",
			"#00ff00",
			"#00ffff",
			"#000000"
		], n = "#ffffff", i = u(e, "scale", null);
		this.width = u(i, "width", 1024, e), this.height = u(i, "height", 768, e), this.zoom = u(i, "zoom", 1, e), this.parent = u(i, "parent", void 0, e), this.scaleMode = u(i, i ? "mode" : "scaleMode", 0, e), this.expandParent = u(i, "expandParent", !0, e), this.autoRound = u(i, "autoRound", !1, e), this.autoCenter = u(i, "autoCenter", 0, e), this.resizeInterval = u(i, "resizeInterval", 500, e), this.fullscreenTarget = u(i, "fullscreenTarget", null, e), this.minWidth = u(i, "min.width", 0, e), this.maxWidth = u(i, "max.width", 0, e), this.minHeight = u(i, "min.height", 0, e), this.maxHeight = u(i, "max.height", 0, e), this.snapWidth = u(i, "snap.width", 0, e), this.snapHeight = u(i, "snap.height", 0, e), this.renderType = u(e, "type", r.AUTO), this.canvas = u(e, "canvas", null), this.context = u(e, "context", null), this.canvasStyle = u(e, "canvasStyle", null), this.customEnvironment = u(e, "customEnvironment", !1), this.sceneConfig = u(e, "scene", null), this.seed = u(e, "seed", [(Date.now() * Math.random()).toString()]), p.RND = new p.RandomDataGenerator(this.seed), this.gameTitle = u(e, "title", ""), this.gameURL = u(e, "url", "https://phaser.io/" + r.LOG_VERSION), this.gameVersion = u(e, "version", ""), this.autoFocus = u(e, "autoFocus", !0), this.stableSort = u(e, "stableSort", -1), this.stableSort === -1 && (this.stableSort = +!!s.browser.es2019), s.features.stableSort = this.stableSort, this.domCreateContainer = u(e, "dom.createContainer", !1), this.domPointerEvents = u(e, "dom.pointerEvents", "none"), this.inputKeyboard = u(e, "input.keyboard", !0), this.inputKeyboardEventTarget = u(e, "input.keyboard.target", window), this.inputKeyboardCapture = u(e, "input.keyboard.capture", []), this.inputMouse = u(e, "input.mouse", !0), this.inputMouseEventTarget = u(e, "input.mouse.target", null), this.inputMousePreventDefaultDown = u(e, "input.mouse.preventDefaultDown", !0), this.inputMousePreventDefaultUp = u(e, "input.mouse.preventDefaultUp", !0), this.inputMousePreventDefaultMove = u(e, "input.mouse.preventDefaultMove", !0), this.inputMousePreventDefaultWheel = u(e, "input.mouse.preventDefaultWheel", !0), this.inputTouch = u(e, "input.touch", s.input.touch), this.inputTouchEventTarget = u(e, "input.touch.target", null), this.inputTouchCapture = u(e, "input.touch.capture", !0), this.inputActivePointers = u(e, "input.activePointers", 1), this.inputSmoothFactor = u(e, "input.smoothFactor", 0), this.inputWindowEvents = u(e, "input.windowEvents", !0), this.inputGamepad = u(e, "input.gamepad", !1), this.inputGamepadEventTarget = u(e, "input.gamepad.target", window), this.disableContextMenu = u(e, "disableContextMenu", !1), this.audio = u(e, "audio", {}), this.hideBanner = u(e, "banner", null) === !1, this.hidePhaser = u(e, "banner.hidePhaser", !1), this.bannerTextColor = u(e, "banner.text", n), this.bannerBackgroundColor = u(e, "banner.background", t), this.gameTitle === "" && this.hidePhaser && (this.hideBanner = !0), this.fps = u(e, "fps", null), this.disablePreFX = u(e, "disablePreFX", !1), this.disablePostFX = u(e, "disablePostFX", !1);
		var a = u(e, "render", null);
		this.pipeline = u(a, "pipeline", null, e), this.autoMobilePipeline = u(a, "autoMobilePipeline", !0, e), this.defaultPipeline = u(a, "defaultPipeline", m.MULTI_PIPELINE, e), this.antialias = u(a, "antialias", !0, e), this.antialiasGL = u(a, "antialiasGL", !0, e), this.mipmapFilter = u(a, "mipmapFilter", "", e), this.desynchronized = u(a, "desynchronized", !1, e), this.roundPixels = u(a, "roundPixels", !1, e), this.pixelArt = u(a, "pixelArt", this.zoom !== 1, e), this.pixelArt && (this.antialias = !1, this.antialiasGL = !1, this.roundPixels = !0), this.transparent = u(a, "transparent", !1, e), this.clearBeforeRender = u(a, "clearBeforeRender", !0, e), this.preserveDrawingBuffer = u(a, "preserveDrawingBuffer", !1, e), this.premultipliedAlpha = u(a, "premultipliedAlpha", !0, e), this.failIfMajorPerformanceCaveat = u(a, "failIfMajorPerformanceCaveat", !1, e), this.powerPreference = u(a, "powerPreference", "default", e), this.batchSize = u(a, "batchSize", 4096, e), this.maxTextures = u(a, "maxTextures", -1, e), this.maxLights = u(a, "maxLights", 10, e);
		var c = u(e, "backgroundColor", 0);
		this.backgroundColor = h(c), this.transparent && (this.backgroundColor = h(0), this.backgroundColor.alpha = 0), this.preBoot = u(e, "callbacks.preBoot", f), this.postBoot = u(e, "callbacks.postBoot", f), this.physics = u(e, "physics", {}), this.defaultPhysicsSystem = u(this.physics, "default", !1), this.loaderBaseURL = u(e, "loader.baseURL", ""), this.loaderPath = u(e, "loader.path", ""), this.loaderMaxParallelDownloads = u(e, "loader.maxParallelDownloads", s.os.android ? 6 : 32), this.loaderCrossOrigin = u(e, "loader.crossOrigin", void 0), this.loaderResponseType = u(e, "loader.responseType", ""), this.loaderAsync = u(e, "loader.async", !0), this.loaderUser = u(e, "loader.user", ""), this.loaderPassword = u(e, "loader.password", ""), this.loaderTimeout = u(e, "loader.timeout", 0), this.loaderMaxRetries = u(e, "loader.maxRetries", 2), this.loaderWithCredentials = u(e, "loader.withCredentials", !1), this.loaderImageLoadType = u(e, "loader.imageLoadType", "XHR"), this.loaderLocalScheme = u(e, "loader.localScheme", ["file://", "capacitor://"]), this.glowFXQuality = u(e, "fx.glow.quality", .1), this.glowFXDistance = u(e, "fx.glow.distance", 10), this.installGlobalPlugins = [], this.installScenePlugins = [];
		var g = u(e, "plugins", null), _ = o.DefaultScene;
		g && (Array.isArray(g) ? this.defaultPlugins = g : d(g) && (this.installGlobalPlugins = l(g, "global", []), this.installScenePlugins = l(g, "scene", []), Array.isArray(g.default) ? _ = g.default : Array.isArray(g.defaultMerge) && (_ = _.concat(g.defaultMerge)))), this.defaultPlugins = _;
		var v = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAACAAAAAg";
		this.defaultImage = u(e, "images.default", v + "AQMAAABJtOi3AAAAA1BMVEX///+nxBvIAAAAAXRSTlMAQObYZgAAABVJREFUeF7NwIEAAAAAgKD9qdeocAMAoAABm3DkcAAAAABJRU5ErkJggg=="), this.missingImage = u(e, "images.missing", v + "CAIAAAD8GO2jAAAAGXRFWHRTb2Z0d2FyZQBBZG9iZSBJbWFnZVJlYWR5ccllPAAAAJ9JREFUeNq01ssOwyAMRFG46v//Mt1ESmgh+DFmE2GPOBARKb2NVjo+17PXLD8a1+pl5+A+wSgFygymWYHBb0FtsKhJDdZlncG2IzJ4ayoMDv20wTmSMzClEgbWYNTAkQ0Z+OJ+A/eWnAaR9+oxCF4Os0H8htsMUp+pwcgBBiMNnAwF8GqIgL2hAzaGFFgZauDPKABmowZ4GL369/0rwACp2yA/ttmvsQAAAABJRU5ErkJggg=="), this.whiteImage = u(e, "images.white", "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAQAAAAECAIAAAAmkwkpAAAAGXRFWHRTb2Z0d2FyZQBBZG9iZSBJbWFnZVJlYWR5ccllPAAAABdJREFUeNpi/P//PwMMMDEgAdwcgAADAJZuAwXJYZOzAAAAAElFTkSuQmCC"), window && (window.FORCE_WEBGL ? this.renderType = r.WEBGL : window.FORCE_CANVAS && (this.renderType = r.CANVAS));
	} });
})), yo = /* @__PURE__ */ e(((e, t) => {
	t.exports = {
		setCrisp: function(e) {
			return [
				"optimizeSpeed",
				"-moz-crisp-edges",
				"-o-crisp-edges",
				"-webkit-optimize-contrast",
				"optimize-contrast",
				"crisp-edges",
				"pixelated"
			].forEach(function(t) {
				e.style["image-rendering"] = t;
			}), e.style.msInterpolationMode = "nearest-neighbor", e;
		},
		setBicubic: function(e) {
			return e.style["image-rendering"] = "auto", e.style.msInterpolationMode = "bicubic", e;
		}
	};
})), bo = /* @__PURE__ */ e(((e, t) => {
	var n = ft(), r = xr(), i = V();
	t.exports = function(e, t) {
		var a = i(t, "callback"), o = i(t, "type", "image/png"), s = i(t, "encoder", .92), c = Math.abs(Math.round(i(t, "x", 0))), l = Math.abs(Math.round(i(t, "y", 0))), u = Math.floor(i(t, "width", e.width)), d = Math.floor(i(t, "height", e.height));
		if (i(t, "getPixel", !1)) {
			var f = e.getContext("2d", { willReadFrequently: !1 }).getImageData(c, l, 1, 1).data;
			a.call(null, new r(f[0], f[1], f[2], f[3]));
		} else if (c !== 0 || l !== 0 || u !== e.width || d !== e.height) {
			var p = n.createWebGL(this, u, d), m = p.getContext("2d", { willReadFrequently: !0 });
			u > 0 && d > 0 && m.drawImage(e, c, l, u, d, 0, 0, u, d);
			var h = new Image();
			h.onerror = function() {
				a.call(null), n.remove(p);
			}, h.onload = function() {
				a.call(null, h), n.remove(p);
			}, h.src = p.toDataURL(o, s);
		} else {
			var g = new Image();
			g.onerror = function() {
				a.call(null);
			}, g.onload = function() {
				a.call(null, g);
			}, g.src = e.toDataURL(o, s);
		}
	};
})), xo = /* @__PURE__ */ e(((e, t) => {
	t.exports = "losewebgl";
})), So = /* @__PURE__ */ e(((e, t) => {
	t.exports = "postrender";
})), Co = /* @__PURE__ */ e(((e, t) => {
	t.exports = "prerender";
})), wo = /* @__PURE__ */ e(((e, t) => {
	t.exports = "render";
})), To = /* @__PURE__ */ e(((e, t) => {
	t.exports = "resize";
})), Eo = /* @__PURE__ */ e(((e, t) => {
	t.exports = "restorewebgl";
})), Do = /* @__PURE__ */ e(((e, t) => {
	t.exports = {
		LOSE_WEBGL: xo(),
		POST_RENDER: So(),
		PRE_RENDER: Co(),
		RENDER: wo(),
		RESIZE: To(),
		RESTORE_WEBGL: Eo()
	};
})), Oo = /* @__PURE__ */ e(((e, t) => {
	var r = n(), i = vt();
	t.exports = function() {
		var e = [], t = i.supportNewBlendModes, n = "source-over";
		return e[r.NORMAL] = n, e[r.ADD] = "lighter", e[r.MULTIPLY] = t ? "multiply" : n, e[r.SCREEN] = t ? "screen" : n, e[r.OVERLAY] = t ? "overlay" : n, e[r.DARKEN] = t ? "darken" : n, e[r.LIGHTEN] = t ? "lighten" : n, e[r.COLOR_DODGE] = t ? "color-dodge" : n, e[r.COLOR_BURN] = t ? "color-burn" : n, e[r.HARD_LIGHT] = t ? "hard-light" : n, e[r.SOFT_LIGHT] = t ? "soft-light" : n, e[r.DIFFERENCE] = t ? "difference" : n, e[r.EXCLUSION] = t ? "exclusion" : n, e[r.HUE] = t ? "hue" : n, e[r.SATURATION] = t ? "saturation" : n, e[r.COLOR] = t ? "color" : n, e[r.LUMINOSITY] = t ? "luminosity" : n, e[r.ERASE] = "destination-out", e[r.SOURCE_IN] = "source-in", e[r.SOURCE_OUT] = "source-out", e[r.SOURCE_ATOP] = "source-atop", e[r.DESTINATION_OVER] = "destination-over", e[r.DESTINATION_IN] = "destination-in", e[r.DESTINATION_OUT] = "destination-out", e[r.DESTINATION_ATOP] = "destination-atop", e[r.LIGHTER] = "lighter", e[r.COPY] = "copy", e[r.XOR] = "xor", e;
	};
})), ko = /* @__PURE__ */ e(((e, t) => {
	t.exports = "addtexture";
})), Ao = /* @__PURE__ */ e(((e, t) => {
	t.exports = "addtexture-";
})), jo = /* @__PURE__ */ e(((e, t) => {
	t.exports = "onerror";
})), Mo = /* @__PURE__ */ e(((e, t) => {
	t.exports = "onload";
})), No = /* @__PURE__ */ e(((e, t) => {
	t.exports = "ready";
})), Po = /* @__PURE__ */ e(((e, t) => {
	t.exports = "removetexture";
})), Fo = /* @__PURE__ */ e(((e, t) => {
	t.exports = "removetexture-";
})), Io = /* @__PURE__ */ e(((e, t) => {
	t.exports = {
		ADD: ko(),
		ADD_KEY: Ao(),
		ERROR: jo(),
		LOAD: Mo(),
		READY: No(),
		REMOVE: Po(),
		REMOVE_KEY: Fo()
	};
})), Lo = /* @__PURE__ */ e(((e, t) => {
	var n = gr(), r = bo(), a = c(), o = i(), s = D(), l = Do(), u = Oo(), d = Ii(), f = Io(), p = B(), m = Wn();
	t.exports = new a({
		Extends: s,
		initialize: function(e) {
			s.call(this);
			var t = e.config;
			this.config = {
				clearBeforeRender: t.clearBeforeRender,
				backgroundColor: t.backgroundColor,
				antialias: t.antialias,
				roundPixels: t.roundPixels,
				transparent: t.transparent
			}, this.game = e, this.type = o.CANVAS, this.drawCount = 0, this.width = 0, this.height = 0, this.gameCanvas = e.canvas;
			var n = {
				alpha: t.transparent,
				desynchronized: t.desynchronized,
				willReadFrequently: !1
			};
			this.gameContext = t.context ? t.context : this.gameCanvas.getContext("2d", n), this.currentContext = this.gameContext, this.antialias = t.antialias, this.blendModes = u(), this.snapshotState = {
				x: 0,
				y: 0,
				width: 1,
				height: 1,
				getPixel: !1,
				callback: null,
				type: "image/png",
				encoder: .92
			}, this._tempMatrix1 = new m(), this._tempMatrix2 = new m(), this._tempMatrix3 = new m(), this.isBooted = !1, this.init();
		},
		init: function() {
			var e = this.game;
			e.events.once(p.BOOT, function() {
				var e = this.config;
				if (!e.transparent) {
					var t = this.gameContext, n = this.gameCanvas;
					t.fillStyle = e.backgroundColor.rgba, t.fillRect(0, 0, n.width, n.height);
				}
			}, this), e.textures.once(f.READY, this.boot, this);
		},
		boot: function() {
			var e = this.game, t = e.scale.baseSize;
			this.width = t.width, this.height = t.height, this.isBooted = !0, e.scale.on(d.RESIZE, this.onResize, this), this.resize(t.width, t.height);
		},
		onResize: function(e, t) {
			(t.width !== this.width || t.height !== this.height) && this.resize(t.width, t.height);
		},
		resize: function(e, t) {
			this.width = e, this.height = t, this.emit(l.RESIZE, e, t);
		},
		resetTransform: function() {
			this.currentContext.setTransform(1, 0, 0, 1, 0, 0);
		},
		setBlendMode: function(e) {
			return this.currentContext.globalCompositeOperation = e, this;
		},
		setContext: function(e) {
			return this.currentContext = e || this.gameContext, this;
		},
		setAlpha: function(e) {
			return this.currentContext.globalAlpha = e, this;
		},
		preRender: function() {
			var e = this.gameContext, t = this.config, n = this.width, r = this.height;
			e.globalAlpha = 1, e.globalCompositeOperation = "source-over", e.setTransform(1, 0, 0, 1, 0, 0), this.emit(l.PRE_RENDER_CLEAR), t.clearBeforeRender && (e.clearRect(0, 0, n, r), t.transparent || (e.fillStyle = t.backgroundColor.rgba, e.fillRect(0, 0, n, r))), e.save(), this.drawCount = 0, this.emit(l.PRE_RENDER);
		},
		render: function(e, t, r) {
			var i = t.length;
			this.emit(l.RENDER, e, r);
			var a = r.x, o = r.y, s = r.width, c = r.height, u = r.renderToTexture ? r.context : e.sys.context;
			u.save(), this.game.scene.customViewports && (u.beginPath(), u.rect(a, o, s, c), u.clip()), r.emit(n.PRE_RENDER, r), this.currentContext = u;
			var d = r.mask;
			d && d.preRenderCanvas(this, null, r._maskCamera), r.transparent || (u.fillStyle = r.backgroundColor.rgba, u.fillRect(a, o, s, c)), u.globalAlpha = r.alpha, u.globalCompositeOperation = "source-over", this.drawCount += i, r.renderToTexture && r.emit(n.PRE_RENDER, r), r.matrix.copyToContext(u);
			for (var f = 0; f < i; f++) {
				var p = t[f];
				p.mask && p.mask.preRenderCanvas(this, p, r), p.renderCanvas(this, p, r), p.mask && p.mask.postRenderCanvas(this, p, r);
			}
			u.setTransform(1, 0, 0, 1, 0, 0), u.globalCompositeOperation = "source-over", u.globalAlpha = 1, r.flashEffect.postRenderCanvas(u), r.fadeEffect.postRenderCanvas(u), r.dirty = !1, d && d.postRenderCanvas(this), u.restore(), r.renderToTexture && (r.emit(n.POST_RENDER, r), r.renderToGame && e.sys.context.drawImage(r.canvas, a, o)), r.emit(n.POST_RENDER, r);
		},
		postRender: function() {
			this.gameContext.restore(), this.emit(l.POST_RENDER);
			var e = this.snapshotState;
			e.callback &&= (r(this.gameCanvas, e), null);
		},
		snapshotCanvas: function(e, t, n, i, a, o, s, c, l) {
			n === void 0 && (n = !1), this.snapshotArea(i, a, o, s, t, c, l);
			var u = this.snapshotState;
			return u.getPixel = n, r(e, u), u.callback = null, this;
		},
		snapshot: function(e, t, n) {
			return this.snapshotArea(0, 0, this.gameCanvas.width, this.gameCanvas.height, e, t, n);
		},
		snapshotArea: function(e, t, n, r, i, a, o) {
			var s = this.snapshotState;
			return s.callback = i, s.type = a, s.encoder = o, s.getPixel = !1, s.x = e, s.y = t, s.width = Math.min(n, this.gameCanvas.width), s.height = Math.min(r, this.gameCanvas.height), this;
		},
		snapshotPixel: function(e, t, n) {
			return this.snapshotArea(e, t, 1, 1, n), this.snapshotState.getPixel = !0, this;
		},
		batchSprite: function(e, t, n, r) {
			var i = n.alpha * e.alpha;
			if (i !== 0) {
				var a = this.currentContext, o = this._tempMatrix1, s = this._tempMatrix2, c = t.canvasData, l = c.x, u = c.y, d = t.cutWidth, f = t.cutHeight, p = t.customPivot, m = t.source.resolution, h = e.displayOriginX, g = e.displayOriginY, _ = -h + t.x, v = -g + t.y;
				if (e.isCropped) {
					var y = e._crop;
					(y.flipX !== e.flipX || y.flipY !== e.flipY) && t.updateCropUVs(y, e.flipX, e.flipY), d = y.cw, f = y.ch, l = y.cx, u = y.cy, _ = -h + y.x, v = -g + y.y, e.flipX && (_ >= 0 ? _ = -(_ + d) : _ < 0 && (_ = Math.abs(_) - d)), e.flipY && (v >= 0 ? v = -(v + f) : v < 0 && (v = Math.abs(v) - f));
				}
				var b = 1, x = 1;
				e.flipX && (p || (_ += -t.realWidth + h * 2), b = -1), e.flipY && (p || (v += -t.realHeight + g * 2), x = -1);
				var S = e.x, C = e.y;
				if (n.roundPixels && (S = Math.floor(S), C = Math.floor(C)), s.applyITRS(S, C, e.rotation, e.scaleX * b, e.scaleY * x), o.copyFrom(n.matrix), r ? (o.multiplyWithOffset(r, -n.scrollX * e.scrollFactorX, -n.scrollY * e.scrollFactorY), s.e = S, s.f = C) : (s.e -= n.scrollX * e.scrollFactorX, s.f -= n.scrollY * e.scrollFactorY), o.multiply(s), n.renderRoundPixels && (o.e = Math.floor(o.e + .5), o.f = Math.floor(o.f + .5)), a.save(), o.setToContext(a), a.globalCompositeOperation = this.blendModes[e.blendMode], a.globalAlpha = i, a.imageSmoothingEnabled = !t.source.scaleMode, e.mask && e.mask.preRenderCanvas(this, e, n), d > 0 && f > 0) {
					var w = d / m, T = f / m;
					n.roundPixels && (_ = Math.floor(_ + .5), v = Math.floor(v + .5), w += .5, T += .5), a.drawImage(t.source.image, l, u, d, f, _, v, w, T);
				}
				e.mask && e.mask.postRenderCanvas(this, e, n), a.restore();
			}
		},
		destroy: function() {
			this.removeAllListeners(), this.game = null, this.gameCanvas = null, this.gameContext = null;
		}
	});
})), Ro = /* @__PURE__ */ e(((e, t) => {
	var n = c(), r = Do();
	t.exports = new n({
		initialize: function(e, t, n, i, a, o, s, c, l) {
			i === void 0 && (i = 1), a === void 0 && (a = 0), o === void 0 && (o = !0), s === void 0 && (s = !1), c === void 0 && (c = !0), l === void 0 && (l = !0), this.renderer = e, this.framebuffer = null, this.texture = null, this.width = 0, this.height = 0, this.scale = i, this.minFilter = a, this.autoClear = o, this.autoResize = !0, this.hasDepthBuffer = c, this.forceClamp = l, this.init(t, n), s ? this.renderer.on(r.RESIZE, this.resize, this) : this.autoResize = !1;
		},
		init: function(e, t) {
			var n = this.renderer;
			this.texture = n.createTextureFromSource(null, e, t, this.minFilter, this.forceClamp), this.framebuffer = n.createFramebuffer(e, t, this.texture, this.hasDepthBuffer), this.width = e, this.height = t;
		},
		setAutoResize: function(e) {
			return e && !this.autoResize ? (this.renderer.on(r.RESIZE, this.resize, this), this.autoResize = !0) : !e && this.autoResize && (this.renderer.off(r.RESIZE, this.resize, this), this.autoResize = !1), this;
		},
		resize: function(e, t) {
			if (this.autoResize && this.willResize(e, t)) {
				var n = this.renderer;
				n.deleteFramebuffer(this.framebuffer), n.deleteTexture(this.texture), this.texture = n.createTextureFromSource(null, e, t, this.minFilter, this.forceClamp), this.framebuffer = n.createFramebuffer(e, t, this.texture, this.hasDepthBuffer), this.width = e, this.height = t;
			}
			return this;
		},
		willResize: function(e, t) {
			return typeof e != "number" || typeof t != "number" ? !1 : (e = Math.round(e * this.scale), t = Math.round(t * this.scale), e = Math.max(e, 1), t = Math.max(t, 1), e !== this.width || t !== this.height);
		},
		bind: function(e, t, n) {
			e === void 0 && (e = !1);
			var r = this.renderer;
			if (e && r.flush(), t && n && this.resize(t, n), r.pushFramebuffer(this.framebuffer, !1, !1), e && this.adjustViewport(), this.autoClear) {
				var i = this.renderer.gl;
				i.clearColor(0, 0, 0, 0), i.clear(i.COLOR_BUFFER_BIT);
			}
			r.clearStencilMask();
		},
		adjustViewport: function() {
			var e = this.renderer.gl;
			e.viewport(0, 0, this.width, this.height), e.disable(e.SCISSOR_TEST);
		},
		clear: function(e, t, n, r) {
			var i = this.renderer, a = i.gl;
			i.pushFramebuffer(this.framebuffer), e !== void 0 && t !== void 0 && n !== void 0 && r !== void 0 ? (a.enable(a.SCISSOR_TEST), a.scissor(e, t, n, r)) : a.disable(a.SCISSOR_TEST), a.clearColor(0, 0, 0, 0), a.clear(a.COLOR_BUFFER_BIT), i.popFramebuffer(), i.resetScissor();
		},
		unbind: function(e) {
			e === void 0 && (e = !1);
			var t = this.renderer;
			return e && t.flush(), t.popFramebuffer();
		},
		destroy: function() {
			var e = this.renderer;
			e.off(r.RESIZE, this.resize, this), e.deleteFramebuffer(this.framebuffer), e.deleteTexture(this.texture), this.renderer = null, this.framebuffer = null, this.texture = null;
		}
	});
})), zo = /* @__PURE__ */ e(((e, t) => {
	t.exports = "#define SHADER_NAME PHASER_BITMAP_MASK_FS\nprecision mediump float;\nuniform vec2 uResolution;\nuniform sampler2D uMainSampler;\nuniform sampler2D uMaskSampler;\nuniform bool uInvertMaskAlpha;\nvoid main ()\n{\n    vec2 uv = gl_FragCoord.xy / uResolution;\n    vec4 mainColor = texture2D(uMainSampler, uv);\n    vec4 maskColor = texture2D(uMaskSampler, uv);\n    if (!uInvertMaskAlpha)\n    {\n        mainColor *= maskColor.a;\n    }\n    else\n    {\n        mainColor *= (1.0 - maskColor.a);\n    }\n    gl_FragColor = mainColor;\n}";
})), Bo = /* @__PURE__ */ e(((e, t) => {
	t.exports = "#define SHADER_NAME PHASER_BITMAP_MASK_VS\nprecision mediump float;\nattribute vec2 inPosition;\nvoid main ()\n{\n    gl_Position = vec4(inPosition, 0.0, 1.0);\n}";
})), Vo = /* @__PURE__ */ e(((e, t) => {
	t.exports = {
		BYTE: {
			enum: 5120,
			size: 1
		},
		UNSIGNED_BYTE: {
			enum: 5121,
			size: 1
		},
		SHORT: {
			enum: 5122,
			size: 2
		},
		UNSIGNED_SHORT: {
			enum: 5123,
			size: 2
		},
		INT: {
			enum: 5124,
			size: 4
		},
		UNSIGNED_INT: {
			enum: 5125,
			size: 4
		},
		FLOAT: {
			enum: 5126,
			size: 4
		}
	};
})), Ho = /* @__PURE__ */ e(((e, t) => {
	t.exports = "pipelineafterflush";
})), Uo = /* @__PURE__ */ e(((e, t) => {
	t.exports = "pipelinebeforeflush";
})), Wo = /* @__PURE__ */ e(((e, t) => {
	t.exports = "pipelinebind";
})), Go = /* @__PURE__ */ e(((e, t) => {
	t.exports = "pipelineboot";
})), Ko = /* @__PURE__ */ e(((e, t) => {
	t.exports = "pipelinedestroy";
})), qo = /* @__PURE__ */ e(((e, t) => {
	t.exports = "pipelinerebind";
})), Jo = /* @__PURE__ */ e(((e, t) => {
	t.exports = "pipelineresize";
})), Yo = /* @__PURE__ */ e(((e, t) => {
	t.exports = {
		AFTER_FLUSH: Ho(),
		BEFORE_FLUSH: Uo(),
		BIND: Wo(),
		BOOT: Go(),
		DESTROY: Ko(),
		REBIND: qo(),
		RESIZE: Jo()
	};
})), Z = /* @__PURE__ */ e(((e, t) => {
	t.exports = {
		getTintFromFloats: function(e, t, n, r) {
			var i = (e * 255 | 0) & 255, a = (t * 255 | 0) & 255, o = (n * 255 | 0) & 255;
			return (((r * 255 | 0) & 255) << 24 | i << 16 | a << 8 | o) >>> 0;
		},
		getTintAppendFloatAlpha: function(e, t) {
			return (((t * 255 | 0) & 255) << 24 | e) >>> 0;
		},
		getTintAppendFloatAlphaAndSwap: function(e, t) {
			var n = e >> 16 & 255, r = e >> 8 & 255, i = (e | 0) & 255;
			return (((t * 255 | 0) & 255) << 24 | i << 16 | r << 8 | n) >>> 0;
		},
		getFloatsFromUintRGB: function(e) {
			var t = e >> 16 & 255, n = e >> 8 & 255, r = (e | 0) & 255;
			return [
				t / 255,
				n / 255,
				r / 255
			];
		},
		checkShaderMax: function(e, t) {
			var n = Math.min(16, e.getParameter(e.MAX_TEXTURE_IMAGE_UNITS));
			return !t || t === -1 ? n : Math.min(n, t);
		},
		parseFragmentShaderMaxTextures: function(e, t) {
			if (!e) return "";
			for (var n = "", r = 0; r < t; r++) r > 0 && (n += "\n	else "), r < t - 1 && (n += "if (outTexId < " + r + ".5)"), n += "\n	{", n += "\n		texture = texture2D(uMainSampler[" + r + "], outTexCoord);", n += "\n	}";
			return e = e.replace(/%count%/gi, t.toString()), e.replace(/%forloop%/gi, n);
		},
		setGlowQuality: function(e, t, n, r) {
			return n === void 0 && (n = t.config.glowFXQuality), r === void 0 && (r = t.config.glowFXDistance), e = e.replace(/__SIZE__/gi, (1 / n / r).toFixed(7)), e = e.replace(/__DIST__/gi, r.toFixed(0) + ".0"), e;
		}
	};
})), Xo = /* @__PURE__ */ e(((e, t) => {
	var n = c(), r = ze(), i = V(), a = Vo();
	t.exports = new n({
		initialize: function(e, t, n, r, i) {
			this.pipeline = e, this.name = t, this.renderer = e.renderer, this.gl = this.renderer.gl, this.fragSrc = r, this.vertSrc = n, this.program = this.renderer.createProgram(n, r), this.attributes, this.vertexComponentCount = 0, this.vertexSize = 0, this.uniforms = {}, this.createAttributes(i), this.createUniforms();
		},
		createAttributes: function(e) {
			var t = 0, n = 0, r = [];
			this.vertexComponentCount = 0;
			for (var o = 0; o < e.length; o++) {
				var s = e[o], c = s.name, l = i(s, "size", 1), u = i(s, "type", a.FLOAT), d = u.enum, f = u.size, p = !!s.normalized;
				r.push({
					name: c,
					size: l,
					type: d,
					normalized: p,
					offset: n,
					enabled: !1,
					location: -1
				}), f === 4 ? t += l : t++, n += l * f;
			}
			this.vertexSize = n, this.vertexComponentCount = t, this.attributes = r;
		},
		bind: function(e, t) {
			return e === void 0 && (e = !1), t === void 0 && (t = !1), t && this.pipeline.flush(), this.renderer.setProgram(this.program), e && this.setAttribPointers(), this;
		},
		rebind: function() {
			return this.renderer.setProgram(this.program), this.setAttribPointers(!0), this;
		},
		setAttribPointers: function(e) {
			e === void 0 && (e = !1);
			for (var t = this.gl, n = this.renderer, r = this.vertexSize, i = this.attributes, a = this.program, o = 0; o < i.length; o++) {
				var s = i[o], c = s.size, l = s.type, u = s.offset, d = s.enabled, f = s.location, p = !!s.normalized;
				if (e) {
					f !== -1 && n.deleteAttribLocation(f);
					var m = this.renderer.createAttribLocation(a, s.name);
					m.webGLAttribLocation >= 0 ? (t.enableVertexAttribArray(m.webGLAttribLocation), t.vertexAttribPointer(m.webGLAttribLocation, c, l, p, r, u), s.enabled = !0, s.location = m) : m.webGLAttribLocation !== -1 && t.disableVertexAttribArray(m.webGLAttribLocation);
				} else d ? t.vertexAttribPointer(f.webGLAttribLocation, c, l, p, r, u) : !d && f !== -1 && f.webGLAttribLocation > -1 && (t.disableVertexAttribArray(f.webGLAttribLocation), s.location = -1);
			}
			return this;
		},
		createUniforms: function() {
			var e = this.gl, t = this.program, n = this.uniforms, r, i, a, o = e.getProgramParameter(t.webGLProgram, e.ACTIVE_UNIFORMS);
			for (r = 0; r < o; r++) {
				var s = e.getActiveUniform(t.webGLProgram, r);
				if (s) {
					i = s.name, a = this.renderer.createUniformLocation(t, i), a !== null && (n[i] = {
						name: i,
						location: a,
						setter: null,
						value1: null,
						value2: null,
						value3: null,
						value4: null
					});
					var c = i.indexOf("[");
					c > 0 && (i = i.substr(0, c), n.hasOwnProperty(i) || (a = this.renderer.createUniformLocation(t, i), a !== null && (n[i] = {
						name: i,
						location: a,
						setter: null,
						value1: null,
						value2: null,
						value3: null,
						value4: null
					})));
				}
			}
			return this;
		},
		syncUniforms: function() {
			var e = this.gl;
			for (var t in this.renderer.setProgram(this.program), this.uniforms) {
				var n = this.uniforms[t];
				n.setter && n.setter.call(e, n.location.webGLUniformLocation, n.value1, n.value2, n.value3, n.value4);
			}
		},
		hasUniform: function(e) {
			return this.uniforms.hasOwnProperty(e);
		},
		resetUniform: function(e) {
			var t = this.uniforms[e];
			return t && (t.value1 = null, t.value2 = null, t.value3 = null, t.value4 = null), this;
		},
		setUniform1: function(e, t, n, r) {
			var i = this.uniforms[t];
			return i && (r || i.value1 !== n) && (i.setter ||= e, i.value1 = n, this.renderer.setProgram(this.program), e.call(this.gl, i.location.webGLUniformLocation, n), this.pipeline.currentShader = this), this;
		},
		setUniform2: function(e, t, n, r, i) {
			var a = this.uniforms[t];
			return a && (i || a.value1 !== n || a.value2 !== r) && (a.setter ||= e, a.value1 = n, a.value2 = r, this.renderer.setProgram(this.program), e.call(this.gl, a.location.webGLUniformLocation, n, r), this.pipeline.currentShader = this), this;
		},
		setUniform3: function(e, t, n, r, i, a) {
			var o = this.uniforms[t];
			return o && (a || o.value1 !== n || o.value2 !== r || o.value3 !== i) && (o.setter ||= e, o.value1 = n, o.value2 = r, o.value3 = i, this.renderer.setProgram(this.program), e.call(this.gl, o.location.webGLUniformLocation, n, r, i), this.pipeline.currentShader = this), this;
		},
		setUniform4: function(e, t, n, r, i, a, o) {
			var s = this.uniforms[t];
			return s && (o || s.value1 !== n || s.value2 !== r || s.value3 !== i || s.value4 !== a) && (s.setter ||= e, s.value1 = n, s.value2 = r, s.value3 = i, s.value4 = a, this.renderer.setProgram(this.program), e.call(this.gl, s.location.webGLUniformLocation, n, r, i, a), this.pipeline.currentShader = this), this;
		},
		setBoolean: function(e, t) {
			return this.setUniform1(this.gl.uniform1i, e, Number(t));
		},
		set1f: function(e, t) {
			return this.setUniform1(this.gl.uniform1f, e, t);
		},
		set2f: function(e, t, n) {
			return this.setUniform2(this.gl.uniform2f, e, t, n);
		},
		set3f: function(e, t, n, r) {
			return this.setUniform3(this.gl.uniform3f, e, t, n, r);
		},
		set4f: function(e, t, n, r, i) {
			return this.setUniform4(this.gl.uniform4f, e, t, n, r, i);
		},
		set1fv: function(e, t) {
			return this.setUniform1(this.gl.uniform1fv, e, t, !0);
		},
		set2fv: function(e, t) {
			return this.setUniform1(this.gl.uniform2fv, e, t, !0);
		},
		set3fv: function(e, t) {
			return this.setUniform1(this.gl.uniform3fv, e, t, !0);
		},
		set4fv: function(e, t) {
			return this.setUniform1(this.gl.uniform4fv, e, t, !0);
		},
		set1iv: function(e, t) {
			return this.setUniform1(this.gl.uniform1iv, e, t, !0);
		},
		set2iv: function(e, t) {
			return this.setUniform1(this.gl.uniform2iv, e, t, !0);
		},
		set3iv: function(e, t) {
			return this.setUniform1(this.gl.uniform3iv, e, t, !0);
		},
		set4iv: function(e, t) {
			return this.setUniform1(this.gl.uniform4iv, e, t, !0);
		},
		set1i: function(e, t) {
			return this.setUniform1(this.gl.uniform1i, e, t);
		},
		set2i: function(e, t, n) {
			return this.setUniform2(this.gl.uniform2i, e, t, n);
		},
		set3i: function(e, t, n, r) {
			return this.setUniform3(this.gl.uniform3i, e, t, n, r);
		},
		set4i: function(e, t, n, r, i) {
			return this.setUniform4(this.gl.uniform4i, e, t, n, r, i);
		},
		setMatrix2fv: function(e, t, n) {
			return this.setUniform2(this.gl.uniformMatrix2fv, e, t, n, !0);
		},
		setMatrix3fv: function(e, t, n) {
			return this.setUniform2(this.gl.uniformMatrix3fv, e, t, n, !0);
		},
		setMatrix4fv: function(e, t, n) {
			return this.setUniform2(this.gl.uniformMatrix4fv, e, t, n, !0);
		},
		createProgram: function(e, t) {
			return e === void 0 && (e = this.vertSrc), t === void 0 && (t = this.fragSrc), this.program && this.renderer.deleteProgram(this.program), this.vertSrc = e, this.fragSrc = t, this.program = this.renderer.createProgram(e, t), this.createUniforms(), this.rebind();
		},
		destroy: function() {
			var e = this.renderer;
			r(this.uniforms, function(t) {
				e.deleteUniformLocation(t.location);
			}), this.uniforms = null, r(this.attributes, function(t) {
				e.deleteAttribLocation(t.location);
			}), this.attributes = null, e.deleteProgram(this.program), this.pipeline = null, this.renderer = null, this.gl = null, this.program = null;
		}
	});
})), Zo = /* @__PURE__ */ e(((e, t) => {
	var n = c(), r = Pn(), i = D(), a = Yo(), o = V(), s = Ha(), l = Do(), u = Ro(), d = Z(), f = Xo();
	t.exports = new n({
		Extends: i,
		initialize: function(e) {
			i.call(this);
			var t = e.game, n = t.renderer, r = n.gl;
			this.name = o(e, "name", "WebGLPipeline"), this.game = t, this.renderer = n, this.manager, this.gl = r, this.view = t.canvas, this.width = 0, this.height = 0, this.vertexCount = 0, this.vertexCapacity = 0, this.vertexData, this.vertexBuffer, this.activeBuffer, this.topology = o(e, "topology", r.TRIANGLES), this.bytes, this.vertexViewF32, this.vertexViewU32, this.active = !0, this.forceZero = o(e, "forceZero", !1), this.hasBooted = !1, this.isPostFX = !1, this.isPreFX = !1, this.renderTargets = [], this.currentRenderTarget, this.shaders = [], this.currentShader, this.projectionMatrix, this.projectionWidth = 0, this.projectionHeight = 0, this.config = e, this.glReset = !1, this.batch = [], this.currentBatch = null, this.currentTexture = null, this.currentUnit = 0, this.activeTextures = [], this.resizeUniform = o(e, "resizeUniform", "");
		},
		boot: function() {
			var e, t = this.gl, n = this.config, r = this.renderer;
			this.isPostFX || (this.projectionMatrix = new s().identity());
			var i = this.renderTargets, c = o(n, "renderTarget", !1);
			typeof c == "boolean" && c && (c = 1);
			var d = r.width, f = r.height;
			if (typeof c == "number") for (e = 0; e < c; e++) i.push(new u(r, d, f, 1, 0, !0));
			else if (Array.isArray(c)) for (e = 0; e < c.length; e++) {
				var p = o(c[e], "scale", 1), m = o(c[e], "minFilter", 0), h = o(c[e], "autoClear", 1), g = o(c[e], "autoResize", !1), _ = o(c[e], "width", null), v = o(c[e], "height", _);
				_ ? i.push(new u(r, _, v, 1, m, h, g)) : i.push(new u(r, d, f, p, m, h, g));
			}
			i.length && (this.currentRenderTarget = i[0]), this.setShadersFromConfig(n);
			var y = this.shaders, b = 0;
			for (e = 0; e < y.length; e++) y[e].vertexSize > b && (b = y[e].vertexSize);
			var x = o(n, "batchSize", r.config.batchSize);
			this.vertexCapacity = x * 6;
			var S = new ArrayBuffer(this.vertexCapacity * b);
			this.vertexData = S, this.bytes = new Uint8Array(S), this.vertexViewF32 = new Float32Array(S), this.vertexViewU32 = new Uint32Array(S);
			var C = o(n, "vertices", null);
			for (C ? (this.vertexViewF32.set(C), this.vertexBuffer = r.createVertexBuffer(S, t.STATIC_DRAW)) : this.vertexBuffer = r.createVertexBuffer(S.byteLength, t.DYNAMIC_DRAW), this.setVertexBuffer(), e = y.length - 1; e >= 0; e--) y[e].rebind();
			this.hasBooted = !0, r.on(l.RESIZE, this.resize, this), r.on(l.PRE_RENDER, this.onPreRender, this), r.on(l.RENDER, this.onRender, this), r.on(l.POST_RENDER, this.onPostRender, this), this.emit(a.BOOT, this), this.onBoot();
		},
		onBoot: function() {},
		onResize: function() {},
		setShader: function(e, t, n) {
			var r = this.renderer;
			return (e !== this.currentShader || r.currentProgram !== this.currentShader.program) && (this.flush(), this.setVertexBuffer(n) && !t && (t = !0), e.bind(t, !1), this.currentShader = e), this;
		},
		getShaderByName: function(e) {
			for (var t = this.shaders, n = 0; n < t.length; n++) if (t[n].name === e) return t[n];
		},
		setShadersFromConfig: function(e) {
			var t, n = this.shaders, i = this.renderer;
			for (t = 0; t < n.length; t++) n[t].destroy();
			var a = "vertShader", s = "fragShader", c = "attributes", l = o(e, a, null), u = d.parseFragmentShaderMaxTextures(o(e, s, null), i.maxTextures), p = o(e, c, null), m = o(e, "shaders", []), h = m.length;
			if (h === 0) l && u && (this.shaders = [new f(this, "default", l, u, r(p))]);
			else {
				var g = [];
				for (t = 0; t < h; t++) {
					var _ = m[t], v, y, b, x;
					if (typeof _ == "string" ? (v = "default", y = l, b = d.parseFragmentShaderMaxTextures(_, i.maxTextures), x = p) : (v = o(_, "name", "default"), y = o(_, a, l), b = d.parseFragmentShaderMaxTextures(o(_, s, u), i.maxTextures), x = o(_, c, p)), v === "default") {
						var S = b.split("\n")[0].trim();
						S.indexOf("#define SHADER_NAME") > -1 && (v = S.substring(20));
					}
					y && b && g.push(new f(this, v, y, b, r(x)));
				}
				this.shaders = g;
			}
			return this.shaders.length === 0 ? console.warn("Pipeline: " + this.name + " - Invalid shader config") : this.currentShader = this.shaders[0], this;
		},
		createBatch: function(e) {
			return this.currentBatch = {
				start: this.vertexCount,
				count: 0,
				texture: [e],
				unit: 0,
				maxUnit: 0
			}, this.currentUnit = 0, this.currentTexture = e, this.batch.push(this.currentBatch), 0;
		},
		addTextureToBatch: function(e) {
			var t = this.currentBatch;
			t && (t.texture.push(e), t.unit++, t.maxUnit++);
		},
		pushBatch: function(e) {
			if (!this.currentBatch || this.forceZero && e !== this.currentTexture) return this.createBatch(e);
			if (e === this.currentTexture) return this.currentUnit;
			var t = this.currentBatch, n = t.texture.indexOf(e);
			return n === -1 ? t.texture.length === this.renderer.maxTextures ? this.createBatch(e) : (t.unit++, t.maxUnit++, t.texture.push(e), this.currentUnit = t.unit, this.currentTexture = e, t.unit) : (this.currentUnit = n, this.currentTexture = e, n);
		},
		setGameObject: function(e, t) {
			return t === void 0 && (t = e.frame), this.pushBatch(t.source.glTexture);
		},
		shouldFlush: function(e) {
			return e === void 0 && (e = 0), this.vertexCount + e > this.vertexCapacity;
		},
		vertexAvailable: function() {
			return this.vertexCapacity - this.vertexCount;
		},
		resize: function(e, t) {
			(e !== this.width || t !== this.height) && this.flush(), this.width = e, this.height = t;
			for (var n = this.renderTargets, r = 0; r < n.length; r++) n[r].resize(e, t);
			return this.setProjectionMatrix(e, t), this.resizeUniform && this.set2f(this.resizeUniform, e, t), this.emit(a.RESIZE, e, t, this), this.onResize(e, t), this;
		},
		setProjectionMatrix: function(e, t) {
			var n = this.projectionMatrix;
			if (!n) return this;
			this.projectionWidth = e, this.projectionHeight = t, n.ortho(0, e, t, 0, -1e3, 1e3);
			for (var r = this.shaders, i = "uProjectionMatrix", a = 0; a < r.length; a++) {
				var o = r[a];
				o.hasUniform(i) && (o.resetUniform(i), o.setMatrix4fv(i, !1, n.val, o));
			}
			return this;
		},
		flipProjectionMatrix: function(e) {
			e === void 0 && (e = !0);
			var t = this.projectionMatrix;
			if (!t) return this;
			var n = this.projectionWidth, r = this.projectionHeight;
			e ? t.ortho(0, n, 0, r, -1e3, 1e3) : t.ortho(0, n, r, 0, -1e3, 1e3), this.setMatrix4fv("uProjectionMatrix", !1, t.val);
		},
		updateProjectionMatrix: function() {
			if (this.projectionMatrix) {
				var e = this.renderer.projectionWidth, t = this.renderer.projectionHeight;
				(this.projectionWidth !== e || this.projectionHeight !== t) && this.setProjectionMatrix(e, t);
			}
		},
		bind: function(e) {
			if (e === void 0 && (e = this.currentShader), this.glReset) return this.rebind(e);
			var t = !1, n = this.gl;
			return n.getParameter(n.ARRAY_BUFFER_BINDING) !== this.vertexBuffer && (n.bindBuffer(n.ARRAY_BUFFER, this.vertexBuffer.webGLBuffer), this.activeBuffer = this.vertexBuffer, t = !0), e.bind(t), this.currentShader = e, this.activeTextures.length = 0, this.emit(a.BIND, this, e), this.onActive(e), this;
		},
		rebind: function(e) {
			this.activeBuffer = null, this.setVertexBuffer();
			for (var t = this.shaders, n = t.length - 1; n >= 0; n--) {
				var r = t[n].rebind();
				e && r !== e || (this.currentShader = r);
			}
			return this.activeTextures.length = 0, this.emit(a.REBIND, this.currentShader), this.onActive(this.currentShader), this.onRebind(), this.glReset = !1, this;
		},
		restoreContext: function() {
			var e = this.shaders, t = !!this.vertexBuffer;
			this.activeBuffer = null, this.activeTextures.length = 0, this.batch.length = 0, this.currentBatch = null, this.currentTexture = null, this.currentUnit = 0, t && this.setVertexBuffer();
			for (var n = 0; n < e.length; n++) {
				var r = e[n];
				r.syncUniforms(), t && r.rebind();
			}
		},
		setVertexBuffer: function(e) {
			if (e === void 0 && (e = this.vertexBuffer), e !== this.activeBuffer) {
				var t = this.gl;
				return this.gl.bindBuffer(t.ARRAY_BUFFER, e.webGLBuffer), this.activeBuffer = e, !0;
			}
			return !1;
		},
		preBatch: function(e) {
			return this.currentRenderTarget && this.currentRenderTarget.bind(), this.onPreBatch(e), this;
		},
		postBatch: function(e) {
			return this.onDraw(this.currentRenderTarget), this.onPostBatch(e), this;
		},
		onDraw: function() {},
		unbind: function() {
			this.currentRenderTarget && this.currentRenderTarget.unbind();
		},
		flush: function(e) {
			if (e === void 0 && (e = !1), this.vertexCount > 0) {
				this.emit(a.BEFORE_FLUSH, this, e), this.onBeforeFlush(e);
				var t = this.gl, n = this.vertexCount, r = this.currentShader.vertexSize, i = this.topology;
				if (this.active) {
					this.setVertexBuffer(), n === this.vertexCapacity ? t.bufferData(t.ARRAY_BUFFER, this.vertexData, t.DYNAMIC_DRAW) : t.bufferSubData(t.ARRAY_BUFFER, 0, this.bytes.subarray(0, n * r));
					var o, s, c, l = this.batch, u = this.activeTextures;
					if (this.forceZero) for (u[0] || t.activeTexture(t.TEXTURE0), o = 0; o < l.length; o++) s = l[o], c = s.texture[0], u[0] !== c && (t.bindTexture(t.TEXTURE_2D, c.webGLTexture), u[0] = c), t.drawArrays(i, s.start, s.count);
					else for (o = 0; o < l.length; o++) {
						s = l[o];
						for (var d = 0; d <= s.maxUnit; d++) c = s.texture[d], u[d] !== c && (t.activeTexture(t.TEXTURE0 + d), t.bindTexture(t.TEXTURE_2D, c.webGLTexture), u[d] = c);
						t.drawArrays(i, s.start, s.count);
					}
				}
				this.vertexCount = 0, this.batch.length = 0, this.currentBatch = null, this.currentTexture = null, this.currentUnit = 0, this.emit(a.AFTER_FLUSH, this, e), this.onAfterFlush(e);
			}
			return this;
		},
		onActive: function() {},
		onBind: function() {},
		onRebind: function() {},
		onBatch: function() {},
		onPreBatch: function() {},
		onPostBatch: function() {},
		onPreRender: function() {},
		onRender: function() {},
		onPostRender: function() {},
		onBeforeFlush: function() {},
		onAfterFlush: function() {},
		batchVert: function(e, t, n, r, i, a, o) {
			var s = this.vertexViewF32, c = this.vertexViewU32, l = this.vertexCount * this.currentShader.vertexComponentCount - 1;
			s[++l] = e, s[++l] = t, s[++l] = n, s[++l] = r, s[++l] = i, s[++l] = a, c[++l] = o, this.vertexCount++, this.currentBatch.count = this.vertexCount - this.currentBatch.start;
		},
		batchQuad: function(e, t, n, r, i, a, o, s, c, l, u, d, f, p, m, h, g, _, v, y) {
			y === void 0 && (y = this.currentUnit);
			var b = !1;
			this.shouldFlush(6) && (this.flush(), b = !0), this.currentBatch || (y = this.setTexture2D(v));
			var x = this.vertexViewF32, S = this.vertexViewU32, C = this.vertexCount * this.currentShader.vertexComponentCount - 1;
			return x[++C] = t, x[++C] = n, x[++C] = l, x[++C] = u, x[++C] = y, x[++C] = _, S[++C] = p, x[++C] = r, x[++C] = i, x[++C] = l, x[++C] = f, x[++C] = y, x[++C] = _, S[++C] = h, x[++C] = a, x[++C] = o, x[++C] = d, x[++C] = f, x[++C] = y, x[++C] = _, S[++C] = g, x[++C] = t, x[++C] = n, x[++C] = l, x[++C] = u, x[++C] = y, x[++C] = _, S[++C] = p, x[++C] = a, x[++C] = o, x[++C] = d, x[++C] = f, x[++C] = y, x[++C] = _, S[++C] = g, x[++C] = s, x[++C] = c, x[++C] = d, x[++C] = u, x[++C] = y, x[++C] = _, S[++C] = m, this.vertexCount += 6, this.currentBatch.count = this.vertexCount - this.currentBatch.start, this.onBatch(e), b;
		},
		batchTri: function(e, t, n, r, i, a, o, s, c, l, u, d, f, p, m, h, g) {
			g === void 0 && (g = this.currentUnit);
			var _ = !1;
			this.shouldFlush(3) && (this.flush(), _ = !0), this.currentBatch || (g = this.setTexture2D(h));
			var v = this.vertexViewF32, y = this.vertexViewU32, b = this.vertexCount * this.currentShader.vertexComponentCount - 1;
			return v[++b] = t, v[++b] = n, v[++b] = s, v[++b] = c, v[++b] = g, v[++b] = m, y[++b] = d, v[++b] = r, v[++b] = i, v[++b] = s, v[++b] = u, v[++b] = g, v[++b] = m, y[++b] = f, v[++b] = a, v[++b] = o, v[++b] = l, v[++b] = u, v[++b] = g, v[++b] = m, y[++b] = p, this.vertexCount += 3, this.currentBatch.count = this.vertexCount - this.currentBatch.start, this.onBatch(e), _;
		},
		drawFillRect: function(e, t, n, r, i, a, o, s) {
			o === void 0 && (o = this.renderer.whiteTexture), s === void 0 && (s = !0), e = Math.floor(e), t = Math.floor(t);
			var c = Math.floor(e + n), l = Math.floor(t + r), u = this.setTexture2D(o), f = d.getTintAppendFloatAlphaAndSwap(i, a), p = 0, m = 0, h = 1, g = 1;
			s && (m = 1, g = 0), this.batchQuad(null, e, t, e, l, c, l, c, t, p, m, h, g, f, f, f, f, 0, o, u);
		},
		setTexture2D: function(e) {
			return e === void 0 && (e = this.renderer.whiteTexture), this.pushBatch(e);
		},
		bindTexture: function(e, t) {
			t === void 0 && (t = 0);
			var n = this.gl;
			return n.activeTexture(n.TEXTURE0 + t), n.bindTexture(n.TEXTURE_2D, e.webGLTexture), this;
		},
		bindRenderTarget: function(e, t) {
			return this.bindTexture(e.texture, t);
		},
		setTime: function(e, t) {
			return this.set1f(e, this.game.loop.getDuration(), t), this;
		},
		setBoolean: function(e, t, n) {
			return n === void 0 && (n = this.currentShader), n.setBoolean(e, t), this;
		},
		set1f: function(e, t, n) {
			return n === void 0 && (n = this.currentShader), n.set1f(e, t), this;
		},
		set2f: function(e, t, n, r) {
			return r === void 0 && (r = this.currentShader), r.set2f(e, t, n), this;
		},
		set3f: function(e, t, n, r, i) {
			return i === void 0 && (i = this.currentShader), i.set3f(e, t, n, r), this;
		},
		set4f: function(e, t, n, r, i, a) {
			return a === void 0 && (a = this.currentShader), a.set4f(e, t, n, r, i), this;
		},
		set1fv: function(e, t, n) {
			return n === void 0 && (n = this.currentShader), n.set1fv(e, t), this;
		},
		set2fv: function(e, t, n) {
			return n === void 0 && (n = this.currentShader), n.set2fv(e, t), this;
		},
		set3fv: function(e, t, n) {
			return n === void 0 && (n = this.currentShader), n.set3fv(e, t), this;
		},
		set4fv: function(e, t, n) {
			return n === void 0 && (n = this.currentShader), n.set4fv(e, t), this;
		},
		set1iv: function(e, t, n) {
			return n === void 0 && (n = this.currentShader), n.set1iv(e, t), this;
		},
		set2iv: function(e, t, n) {
			return n === void 0 && (n = this.currentShader), n.set2iv(e, t), this;
		},
		set3iv: function(e, t, n) {
			return n === void 0 && (n = this.currentShader), n.set3iv(e, t), this;
		},
		set4iv: function(e, t, n) {
			return n === void 0 && (n = this.currentShader), n.set4iv(e, t), this;
		},
		set1i: function(e, t, n) {
			return n === void 0 && (n = this.currentShader), n.set1i(e, t), this;
		},
		set2i: function(e, t, n, r) {
			return r === void 0 && (r = this.currentShader), r.set2i(e, t, n), this;
		},
		set3i: function(e, t, n, r, i) {
			return i === void 0 && (i = this.currentShader), i.set3i(e, t, n, r), this;
		},
		set4i: function(e, t, n, r, i, a) {
			return a === void 0 && (a = this.currentShader), a.set4i(e, t, n, r, i), this;
		},
		setMatrix2fv: function(e, t, n, r) {
			return r === void 0 && (r = this.currentShader), r.setMatrix2fv(e, t, n), this;
		},
		setMatrix3fv: function(e, t, n, r) {
			return r === void 0 && (r = this.currentShader), r.setMatrix3fv(e, t, n), this;
		},
		setMatrix4fv: function(e, t, n, r) {
			return r === void 0 && (r = this.currentShader), r.setMatrix4fv(e, t, n), this;
		},
		destroy: function() {
			this.emit(a.DESTROY, this);
			var e, t = this.shaders;
			for (e = 0; e < t.length; e++) t[e].destroy();
			var n = this.renderTargets;
			for (e = 0; e < n.length; e++) n[e].destroy();
			var r = this.renderer;
			return r.deleteBuffer(this.vertexBuffer), r.off(l.RESIZE, this.resize, this), r.off(l.PRE_RENDER, this.onPreRender, this), r.off(l.RENDER, this.onRender, this), r.off(l.POST_RENDER, this.onPostRender, this), this.removeAllListeners(), this.game = null, this.renderer = null, this.manager = null, this.gl = null, this.view = null, this.shaders = null, this.renderTargets = null, this.bytes = null, this.vertexViewF32 = null, this.vertexViewU32 = null, this.vertexData = null, this.vertexBuffer = null, this.currentShader = null, this.currentRenderTarget = null, this.activeTextures = null, this;
		}
	});
})), Qo = /* @__PURE__ */ e(((e, t) => {
	var n = c(), r = V(), i = zo(), a = Bo(), o = Vo(), s = Zo();
	t.exports = new n({
		Extends: s,
		initialize: function(e) {
			e.fragShader = r(e, "fragShader", i), e.vertShader = r(e, "vertShader", a), e.batchSize = r(e, "batchSize", 1), e.vertices = r(e, "vertices", [
				-1,
				1,
				-1,
				-7,
				7,
				1
			]), e.attributes = r(e, "attributes", [{
				name: "inPosition",
				size: 2,
				type: o.FLOAT
			}]), s.call(this, e);
		},
		boot: function() {
			s.prototype.boot.call(this), this.set1i("uMainSampler", 0), this.set1i("uMaskSampler", 1);
		},
		resize: function(e, t) {
			s.prototype.resize.call(this, e, t), this.set2f("uResolution", e, t);
		},
		beginMask: function(e, t, n) {
			this.renderer.beginBitmapMask(e, n);
		},
		endMask: function(e, t, n) {
			var r = this.gl, i = this.renderer, a = e.bitmapMask;
			a && r && (i.drawBitmapMask(a, t, this), n && this.set2f("uResolution", n.width, n.height), this.set1i("uInvertMaskAlpha", e.invertAlpha), r.drawArrays(this.topology, 0, 3), n && this.set2f("uResolution", this.width, this.height), r.bindTexture(r.TEXTURE_2D, null));
		}
	});
})), $o = /* @__PURE__ */ e(((e, t) => {
	t.exports = "#define SHADER_NAME BARREL_FS\nprecision mediump float;\nuniform sampler2D uMainSampler;\nuniform float amount;\nvarying vec2 outTexCoord;\nvec2 Distort(vec2 p)\n{\n    float theta  = atan(p.y, p.x);\n    float radius = length(p);\n    radius = pow(radius, amount);\n    p.x = radius * cos(theta);\n    p.y = radius * sin(theta);\n    return 0.5 * (p + 1.0);\n}\nvoid main()\n{\n    vec2 xy = 2.0 * outTexCoord - 1.0;\n    vec2 texCoord = outTexCoord;\n    if (length(xy) < 1.0)\n    {\n        texCoord = Distort(xy);\n    }\n    gl_FragColor = texture2D(uMainSampler, texCoord);\n}";
})), es = /* @__PURE__ */ e(((e, t) => {
	t.exports = "#define SHADER_NAME PHASER_POSTFX_FS\nprecision mediump float;\nuniform sampler2D uMainSampler;\nvarying vec2 outTexCoord;\nvoid main ()\n{\n    gl_FragColor = texture2D(uMainSampler, outTexCoord);\n}";
})), ts = /* @__PURE__ */ e(((e, t) => {
	t.exports = "#define SHADER_NAME PHASER_QUAD_VS\nprecision mediump float;\nattribute vec2 inPosition;\nattribute vec2 inTexCoord;\nvarying vec2 outFragCoord;\nvarying vec2 outTexCoord;\nvoid main ()\n{\n    outFragCoord = inPosition.xy * 0.5 + 0.5;\n    outTexCoord = inTexCoord;\n    gl_Position = vec4(inPosition, 0, 1);\n}";
})), Q = /* @__PURE__ */ e(((e, t) => {
	var n = c(), r = At(), i = V(), a = es(), o = ts(), s = Zo();
	t.exports = new n({
		Extends: s,
		initialize: function(e) {
			e.renderTarget = i(e, "renderTarget", 1), e.fragShader = i(e, "fragShader", a), e.vertShader = i(e, "vertShader", o), e.attributes = i(e, "attributes", [{
				name: "inPosition",
				size: 2
			}, {
				name: "inTexCoord",
				size: 2
			}]), e.batchSize = 1, e.vertices = [
				-1,
				-1,
				0,
				0,
				-1,
				1,
				0,
				1,
				1,
				1,
				1,
				1,
				-1,
				-1,
				0,
				0,
				1,
				1,
				1,
				1,
				1,
				-1,
				1,
				0
			], s.call(this, e), this.isPostFX = !0, this.gameObject, this.controller, this.colorMatrix = new r(), this.fullFrame1, this.fullFrame2, this.halfFrame1, this.halfFrame2, this.renderer.isBooted && (this.manager = this.renderer.pipelines);
		},
		bootFX: function() {
			s.prototype.boot.call(this);
			var e = this.manager.UTILITY_PIPELINE;
			this.fullFrame1 = e.fullFrame1, this.fullFrame2 = e.fullFrame2, this.halfFrame1 = e.halfFrame1, this.halfFrame2 = e.halfFrame2;
			var t = this.renderer;
			this.set1i("uMainSampler", 0), this.set2f("uResolution", t.width, t.height);
			for (var n = this.renderTargets, r = 0; r < n.length; r++) n[r].autoResize = !0;
		},
		postBatch: function(e) {
			return this.hasBooted || (this.bootFX(), this.currentRenderTarget && this.currentRenderTarget.bind()), this.onDraw(this.currentRenderTarget), this.onPostBatch(e), this;
		},
		onDraw: function(e) {
			this.bindAndDraw(e);
		},
		getController: function(e) {
			return e === void 0 ? this.controller ? this.controller : this : e;
		},
		copySprite: function(e, t, n) {
			n === void 0 && (n = !1);
			var r = this.gl;
			r.activeTexture(r.TEXTURE0), r.bindTexture(r.TEXTURE_2D, e.texture.webGLTexture);
			var i = r.getParameter(r.FRAMEBUFFER_BINDING);
			r.bindFramebuffer(r.FRAMEBUFFER, t.framebuffer.webGLFramebuffer), r.framebufferTexture2D(r.FRAMEBUFFER, r.COLOR_ATTACHMENT0, r.TEXTURE_2D, t.texture.webGLTexture, 0), r.clearColor(0, 0, 0, 0), r.clear(r.COLOR_BUFFER_BIT), r.bufferData(r.ARRAY_BUFFER, this.vertexData, r.STATIC_DRAW), r.drawArrays(r.TRIANGLES, 0, 6), n && (r.bindTexture(r.TEXTURE_2D, null), r.bindFramebuffer(r.FRAMEBUFFER, i));
		},
		copyFrame: function(e, t, n, r, i) {
			this.manager.copyFrame(e, t, n, r, i);
		},
		copyToGame: function(e) {
			this.manager.copyToGame(e);
		},
		drawFrame: function(e, t, n) {
			this.manager.drawFrame(e, t, n, this.colorMatrix);
		},
		blendFrames: function(e, t, n, r, i) {
			this.manager.blendFrames(e, t, n, r, i);
		},
		blendFramesAdditive: function(e, t, n, r, i) {
			this.manager.blendFramesAdditive(e, t, n, r, i);
		},
		clearFrame: function(e, t) {
			this.manager.clearFrame(e, t);
		},
		blitFrame: function(e, t, n, r, i, a) {
			this.manager.blitFrame(e, t, n, r, i, a);
		},
		copyFrameRect: function(e, t, n, r, i, a, o, s) {
			this.manager.copyFrameRect(e, t, n, r, i, a, o, s);
		},
		bindAndDraw: function(e, t, n, r, i) {
			n === void 0 && (n = !0), r === void 0 && (r = !0);
			var a = this.gl, o = this.renderer;
			this.bind(i), this.set1i("uMainSampler", 0), t ? (a.viewport(0, 0, t.width, t.height), a.bindFramebuffer(a.FRAMEBUFFER, t.framebuffer.webGLFramebuffer), a.framebufferTexture2D(a.FRAMEBUFFER, a.COLOR_ATTACHMENT0, a.TEXTURE_2D, t.texture.webGLTexture, 0), n && (r ? a.clearColor(0, 0, 0, 0) : a.clearColor(0, 0, 0, 1), a.clear(a.COLOR_BUFFER_BIT))) : (o.popFramebuffer(!1, !1), o.currentFramebuffer || a.viewport(0, 0, o.width, o.height)), o.restoreStencilMask(), a.activeTexture(a.TEXTURE0), a.bindTexture(a.TEXTURE_2D, e.texture.webGLTexture), a.bufferData(a.ARRAY_BUFFER, this.vertexData, a.STATIC_DRAW), a.drawArrays(a.TRIANGLES, 0, 6), t && (a.bindTexture(a.TEXTURE_2D, null), a.bindFramebuffer(a.FRAMEBUFFER, o.currentFramebuffer.webGLFramebuffer));
		},
		destroy: function() {
			return this.controller && this.controller.destroy(), this.gameObject = null, this.controller = null, this.colorMatrix = null, this.fullFrame1 = null, this.fullFrame2 = null, this.halfFrame1 = null, this.halfFrame2 = null, this.manager.removePostPipeline(this), s.prototype.destroy.call(this), this;
		}
	});
})), ns = /* @__PURE__ */ e(((e, t) => {
	var n = c(), r = $o(), i = Q();
	t.exports = new n({
		Extends: i,
		initialize: function(e) {
			i.call(this, {
				game: e,
				fragShader: r
			}), this.amount = 1;
		},
		onPreRender: function(e, t) {
			e = this.getController(e), this.set1f("amount", e.amount, t);
		}
	});
})), rs = /* @__PURE__ */ e(((e, t) => {
	t.exports = "#define SHADER_NAME BLOOM_FS\nprecision mediump float;\nuniform sampler2D uMainSampler;\nuniform vec2 offset;\nuniform float strength;\nuniform vec3 color;\nvarying vec2 outTexCoord;\nvoid main ()\n{\n    vec4 sum = texture2D(uMainSampler, outTexCoord) * 0.204164 * strength;\n    sum = sum + texture2D(uMainSampler, outTexCoord + offset * 1.407333) * 0.304005;\n    sum = sum + texture2D(uMainSampler, outTexCoord - offset * 1.407333) * 0.304005;\n    sum = sum + texture2D(uMainSampler, outTexCoord + offset * 3.294215) * 0.093913;\n    gl_FragColor = (sum + texture2D(uMainSampler, outTexCoord - offset * 3.294215) * 0.093913) * vec4(color, 1);\n}";
})), is = /* @__PURE__ */ e(((e, t) => {
	var n = c(), r = rs(), i = Q();
	t.exports = new n({
		Extends: i,
		initialize: function(e) {
			i.call(this, {
				game: e,
				fragShader: r
			}), this.steps = 4, this.offsetX = 1, this.offsetY = 1, this.blurStrength = 1, this.strength = 1, this.glcolor = [
				1,
				1,
				1
			];
		},
		onPreRender: function(e) {
			e = this.getController(e), this.set1f("strength", e.blurStrength), this.set3fv("color", e.glcolor);
		},
		onDraw: function(e) {
			var t = this.getController(), n = this.fullFrame1, r = this.fullFrame2;
			this.copyFrame(e, r);
			for (var i = 2 / e.width * t.offsetX, a = 2 / e.height * t.offsetY, o = 0; o < t.steps; o++) this.set2f("offset", i, 0), this.copySprite(e, n), this.set2f("offset", 0, a), this.copySprite(n, e);
			this.blendFrames(r, e, n, t.strength), this.copyToGame(n);
		}
	});
})), as = /* @__PURE__ */ e(((e, t) => {
	t.exports = "#define SHADER_NAME BLUR_LOW_FS\nprecision mediump float;\nuniform sampler2D uMainSampler;\nuniform vec2 resolution;\nuniform vec2 offset;\nuniform float strength;\nuniform vec3 color;\nvarying vec2 outTexCoord;\nvoid main ()\n{\n    vec2 uv = outTexCoord;\n    vec4 col = vec4(0.0);\n    vec2 offset = vec2(1.333) * offset * strength;\n    col += texture2D(uMainSampler, uv) * 0.29411764705882354;\n    col += texture2D(uMainSampler, uv + (offset / resolution)) * 0.35294117647058826;\n    col += texture2D(uMainSampler, uv - (offset / resolution)) * 0.35294117647058826;\n    gl_FragColor = col * vec4(color, 1.0);\n}";
})), os = /* @__PURE__ */ e(((e, t) => {
	t.exports = "#define SHADER_NAME BLUR_MED_FS\nprecision mediump float;\nuniform sampler2D uMainSampler;\nuniform vec2 resolution;\nuniform vec2 offset;\nuniform float strength;\nuniform vec3 color;\nvarying vec2 outTexCoord;\nvoid main ()\n{\n    vec2 uv = outTexCoord;\n    vec4 col = vec4(0.0);\n    vec2 off1 = vec2(1.3846153846) * offset * strength;\n    vec2 off2 = vec2(3.2307692308) * offset * strength;\n    col += texture2D(uMainSampler, uv) * 0.2270270270;\n    col += texture2D(uMainSampler, uv + (off1 / resolution)) * 0.3162162162;\n    col += texture2D(uMainSampler, uv - (off1 / resolution)) * 0.3162162162;\n    col += texture2D(uMainSampler, uv + (off2 / resolution)) * 0.0702702703;\n    col += texture2D(uMainSampler, uv - (off2 / resolution)) * 0.0702702703;\n    gl_FragColor = col * vec4(color, 1.0);\n}";
})), ss = /* @__PURE__ */ e(((e, t) => {
	t.exports = "#define SHADER_NAME BLUR_HIGH_FS\nprecision mediump float;\nuniform sampler2D uMainSampler;\nuniform vec2 resolution;\nuniform vec2 offset;\nuniform float strength;\nuniform vec3 color;\nvarying vec2 outTexCoord;\nvoid main ()\n{\n    vec2 uv = outTexCoord;\n    vec4 col = vec4(0.0);\n    vec2 off1 = vec2(1.411764705882353) * offset * strength;\n    vec2 off2 = vec2(3.2941176470588234) * offset * strength;\n    vec2 off3 = vec2(5.176470588235294) * offset * strength;\n    col += texture2D(uMainSampler, uv) * 0.1964825501511404;\n    col += texture2D(uMainSampler, uv + (off1 / resolution)) * 0.2969069646728344;\n    col += texture2D(uMainSampler, uv - (off1 / resolution)) * 0.2969069646728344;\n    col += texture2D(uMainSampler, uv + (off2 / resolution)) * 0.09447039785044732;\n    col += texture2D(uMainSampler, uv - (off2 / resolution)) * 0.09447039785044732;\n    col += texture2D(uMainSampler, uv + (off3 / resolution)) * 0.010381362401148057;\n    col += texture2D(uMainSampler, uv - (off3 / resolution)) * 0.010381362401148057;\n    gl_FragColor = col * vec4(color, 1.0);\n}";
})), cs = /* @__PURE__ */ e(((e, t) => {
	var n = c(), r = as(), i = os(), a = ss(), o = Q();
	t.exports = new n({
		Extends: o,
		initialize: function(e) {
			o.call(this, {
				game: e,
				shaders: [
					{
						name: "Gaussian5",
						fragShader: r
					},
					{
						name: "Gaussian9",
						fragShader: i
					},
					{
						name: "Gaussian13",
						fragShader: a
					}
				]
			}), this.activeShader = this.shaders[0], this.x = 2, this.y = 2, this.steps = 4, this.strength = 1, this.glcolor = [
				1,
				1,
				1
			];
		},
		setQualityLow: function() {
			return this.activeShader = this.shaders[0], this;
		},
		setQualityMedium: function() {
			return this.activeShader = this.shaders[1], this;
		},
		setQualityHigh: function() {
			return this.activeShader = this.shaders[2], this;
		},
		onDraw: function(e) {
			var t = this.getController(), n = this.gl, r = this.fullFrame1, i = n.getParameter(n.FRAMEBUFFER_BINDING);
			this.bind(this.shaders[t.quality]), n.activeTexture(n.TEXTURE0), n.viewport(0, 0, e.width, e.height), this.set1i("uMainSampler", 0), this.set2f("resolution", e.width, e.height), this.set1f("strength", t.strength), this.set3fv("color", t.glcolor);
			for (var a = 0; a < t.steps; a++) this.set2f("offset", t.x, 0), this.copySprite(e, r), this.set2f("offset", 0, t.y), this.copySprite(r, e);
			n.bindFramebuffer(n.FRAMEBUFFER, i), n.bindTexture(n.TEXTURE_2D, null), this.copyToGame(e);
		}
	});
})), ls = /* @__PURE__ */ e(((e, t) => {
	t.exports = "#define SHADER_NAME BOKEH_FS\nprecision mediump float;\n#define ITERATIONS 100.0\n#define ONEOVER_ITR 1.0 / ITERATIONS\n#define PI 3.141596\n#define GOLDEN_ANGLE 2.39996323\nuniform sampler2D uMainSampler;\nuniform vec2 resolution;\nuniform float radius;\nuniform float amount;\nuniform float contrast;\nuniform bool isTiltShift;\nuniform float strength;\nuniform vec2 blur;\nvarying vec2 outTexCoord;\nvec2 Sample (in float theta, inout float r)\n{\n    r += 1.0 / r;\n    return (r - 1.0) * vec2(cos(theta), sin(theta)) * 0.06;\n}\nvec3 Bokeh (sampler2D tex, vec2 uv, float radius)\n{\n    vec3 acc = vec3(0.0);\n    vec3 div = vec3(0.0);\n    vec2 pixel = vec2(resolution.y / resolution.x, 1.0) * radius * .025;\n    float r = 1.0;\n    for (float j = 0.0; j < GOLDEN_ANGLE * ITERATIONS; j += GOLDEN_ANGLE)\n    {\n        vec3 col = texture2D(tex, uv + pixel * Sample(j, r)).xyz;\n        col = contrast > 0.0 ? col * col * (1.0 + contrast) : col;\n        vec3 bokeh = vec3(0.5) + pow(col, vec3(10.0)) * amount;\n        acc += col * bokeh;\n        div += bokeh;\n    }\n    return acc / div;\n}\nvoid main ()\n{\n    float shift = 1.0;\n    if (isTiltShift)\n    {\n        vec2 uv = vec2(gl_FragCoord.xy / resolution + vec2(-0.5, -0.5)) * 2.0;\n        float centerStrength = 1.0;\n        shift = length(uv * blur * strength) * centerStrength;\n    }\n    gl_FragColor = vec4(Bokeh(uMainSampler, outTexCoord * vec2(1.0, 1.0), radius * shift), 0.0);\n}";
})), us = /* @__PURE__ */ e(((e, t) => {
	var n = c(), r = ls(), i = Q();
	t.exports = new n({
		Extends: i,
		initialize: function(e) {
			i.call(this, {
				game: e,
				fragShader: r
			}), this.isTiltShift = !1, this.strength = 1, this.blurX = 1, this.blurY = 1, this.radius = .5, this.amount = 1, this.contrast = .2;
		},
		onPreRender: function(e, t, n, r) {
			e = this.getController(e), this.set1f("radius", e.radius, t), this.set1f("amount", e.amount, t), this.set1f("contrast", e.contrast, t), this.set1f("strength", e.strength, t), this.set2f("blur", e.blurX, e.blurY, t), this.setBoolean("isTiltShift", e.isTiltShift, t), n && r && this.set2f("resolution", n, r, t);
		},
		onDraw: function(e) {
			this.set2f("resolution", e.width, e.height), this.bindAndDraw(e);
		}
	});
})), ds = /* @__PURE__ */ e(((e, t) => {
	t.exports = "#define SHADER_NAME CIRCLE_FS\nprecision mediump float;\nuniform sampler2D uMainSampler;\nuniform vec2 resolution;\nuniform vec3 color;\nuniform vec4 backgroundColor;\nuniform float thickness;\nuniform float scale;\nuniform float feather;\nvarying vec2 outTexCoord;\nvoid main ()\n{\n    vec4 texture = texture2D(uMainSampler, outTexCoord);\n    vec2 position = (gl_FragCoord.xy / resolution.xy) * 2.0 - 1.0;\n    float aspectRatio = resolution.x / resolution.y;\n    position.x *= aspectRatio;\n    float grad = length(position);\n    float outer = aspectRatio;\n    float inner = outer - (thickness * 2.0 / resolution.y);\n    if (aspectRatio >= 1.0)\n    {\n        float f = 2.0 + (resolution.y / resolution.x);\n        outer = 1.0;\n        inner = 1.0 - (thickness * f / resolution.x);\n    }\n    outer *= scale;\n    inner *= scale;\n    float circle = smoothstep(outer, outer - 0.01, grad);\n    float ring = circle - smoothstep(inner, inner - feather, grad);\n    texture = mix(backgroundColor * backgroundColor.a, texture, texture.a);\n    texture = (texture * (circle - ring));\n    gl_FragColor = vec4(texture.rgb + (ring * color), texture.a);\n}";
})), fs = /* @__PURE__ */ e(((e, t) => {
	var n = c(), r = ds(), i = Q();
	t.exports = new n({
		Extends: i,
		initialize: function(e) {
			i.call(this, {
				game: e,
				fragShader: r
			}), this.scale = 1, this.feather = .005, this.thickness = 8, this.glcolor = [
				1,
				.2,
				.7
			], this.glcolor2 = [
				1,
				0,
				0,
				.4
			];
		},
		onPreRender: function(e, t, n, r) {
			e = this.getController(e), this.set1f("scale", e.scale, t), this.set1f("feather", e.feather, t), this.set1f("thickness", e.thickness, t), this.set3fv("color", e.glcolor, t), this.set4fv("backgroundColor", e.glcolor2, t), n && r && this.set2f("resolution", n, r, t);
		},
		onDraw: function(e) {
			this.set2f("resolution", e.width, e.height), this.bindAndDraw(e);
		}
	});
})), ps = /* @__PURE__ */ e(((e, t) => {
	var n = c(), r = Q();
	t.exports = new n({
		Extends: r,
		initialize: function(e) {
			r.call(this, { game: e });
		},
		onDraw: function(e) {
			var t = this.fullFrame1;
			this.controller ? this.manager.drawFrame(e, t, !0, this.controller) : this.drawFrame(e, t), this.copyToGame(t);
		}
	});
})), ms = /* @__PURE__ */ e(((e, t) => {
	t.exports = "#define SHADER_NAME DISPLACEMENT_FS\nprecision mediump float;\nuniform sampler2D uMainSampler;\nuniform sampler2D uDisplacementSampler;\nuniform vec2 amount;\nvarying vec2 outTexCoord;\nvoid main ()\n{\n    vec2 disp = (-vec2(0.5, 0.5) + texture2D(uDisplacementSampler, outTexCoord).rr) * amount;\n    gl_FragColor = texture2D(uMainSampler, outTexCoord + disp).rgba;\n}";
})), hs = /* @__PURE__ */ e(((e, t) => {
	var n = c(), r = ms(), i = Q();
	t.exports = new n({
		Extends: i,
		initialize: function(e) {
			i.call(this, {
				game: e,
				fragShader: r
			}), this.x = .005, this.y = .005, this.glTexture;
		},
		onBoot: function() {
			this.setTexture("__WHITE");
		},
		setTexture: function(e) {
			var t = this.game.textures.getFrame(e);
			t && (this.glTexture = t.glTexture);
		},
		onDraw: function(e) {
			var t = this.getController(), n = this.fullFrame1;
			this.bind(), this.set1i("uMainSampler", 0), this.set1i("uDisplacementSampler", 1), this.set2f("amount", t.x, t.y), this.bindTexture(t.glTexture, 1), this.copySprite(e, n), this.copyToGame(n);
		}
	});
})), gs = /* @__PURE__ */ e(((e, t) => {
	t.exports = "#define SHADER_NAME GLOW_FS\nprecision mediump float;\nuniform sampler2D uMainSampler;\nvarying vec2 outTexCoord;\nuniform float outerStrength;\nuniform float innerStrength;\nuniform vec2 resolution;\nuniform vec4 glowColor;\nuniform bool knockout;\nconst float PI = 3.14159265358979323846264;\nconst float DIST = __DIST__;\nconst float SIZE = min(__SIZE__, PI * 2.0);\nconst float STEP = ceil(PI * 2.0 / SIZE);\nconst float MAX_ALPHA = STEP * DIST * (DIST + 1.0) / 2.0;\nvoid main ()\n{\n    vec2 px = vec2(1.0 / resolution.x, 1.0 / resolution.y);\n    float totalAlpha = 0.0;\n    vec2 direction;\n    vec2 displaced;\n    vec4 color;\n    for (float angle = 0.0; angle < PI * 2.0; angle += SIZE)\n    {\n        direction = vec2(cos(angle), sin(angle)) * px;\n        for (float curDistance = 0.0; curDistance < DIST; curDistance++)\n        {\n            displaced = outTexCoord + direction * (curDistance + 1.0);\n            color = texture2D(uMainSampler, displaced);\n            totalAlpha += (DIST - curDistance) * color.a;\n        }\n    }\n    color = texture2D(uMainSampler, outTexCoord);\n    float alphaRatio = (totalAlpha / MAX_ALPHA);\n    float innerGlowAlpha = (1.0 - alphaRatio) * innerStrength * color.a;\n    float innerGlowStrength = min(1.0, innerGlowAlpha);\n    vec4 innerColor = mix(color, glowColor, innerGlowStrength);\n    float outerGlowAlpha = alphaRatio * outerStrength * (1.0 - color.a);\n    float outerGlowStrength = min(1.0 - innerColor.a, outerGlowAlpha);\n    vec4 outerGlowColor = outerGlowStrength * glowColor.rgba;\n    if (knockout)\n    {\n        float resultAlpha = outerGlowAlpha + innerGlowAlpha;\n        gl_FragColor = vec4(glowColor.rgb * resultAlpha, resultAlpha);\n    }\n    else\n    {\n        gl_FragColor = innerColor + outerGlowColor;\n    }\n}";
})), _s = /* @__PURE__ */ e(((e, t) => {
	var n = c(), r = V(), i = gs(), a = Q(), o = Z();
	t.exports = new n({
		Extends: a,
		initialize: function(e, t) {
			var n = r(t, "quality", .1), s = r(t, "distance", 10);
			a.call(this, {
				game: e,
				fragShader: o.setGlowQuality(i, e, n, s)
			}), this.outerStrength = 4, this.innerStrength = 0, this.knockout = !1, this.glcolor = [
				1,
				1,
				1,
				1
			];
		},
		onPreRender: function(e, t, n, r) {
			e = this.getController(e), this.set1f("outerStrength", e.outerStrength, t), this.set1f("innerStrength", e.innerStrength, t), this.set4fv("glowColor", e.glcolor, t), this.setBoolean("knockout", e.knockout, t), n && r && this.set2f("resolution", n, r, t);
		},
		onDraw: function(e) {
			this.set2f("resolution", e.width, e.height), this.bindAndDraw(e);
		}
	});
})), vs = /* @__PURE__ */ e(((e, t) => {
	t.exports = "#define SHADER_NAME GRADIENT_FS\n#define SRGB_TO_LINEAR(c) pow((c), vec3(2.2))\n#define LINEAR_TO_SRGB(c) pow((c), vec3(1.0 / 2.2))\n#define SRGB(r, g, b) SRGB_TO_LINEAR(vec3(float(r), float(g), float(b)) / 255.0)\nprecision mediump float;\nuniform sampler2D uMainSampler;\nuniform vec2 positionFrom;\nuniform vec2 positionTo;\nuniform vec3 color1;\nuniform vec3 color2;\nuniform float alpha;\nuniform int size;\nvarying vec2 outTexCoord;\nfloat gradientNoise(in vec2 uv)\n{\n    const vec3 magic = vec3(0.06711056, 0.00583715, 52.9829189);\n    return fract(magic.z * fract(dot(uv, magic.xy)));\n}\nfloat stepped (in float s, in float scale, in int steps)\n{\n    return steps > 0 ? floor( s / ((1.0 * scale) / float(steps))) * 1.0 / float(steps - 1) : s;\n}\nvoid main ()\n{\n    vec2 a = positionFrom;\n    vec2 b = positionTo;\n    vec2 ba = b - a;\n    float d = dot(outTexCoord - a, ba) / dot(ba, ba);\n    float t = size > 0 ? stepped(d, 1.0, size) : d;\n    t = smoothstep(0.0, 1.0, clamp(t, 0.0, 1.0));\n    vec3 color = mix(SRGB(color1.r, color1.g, color1.b), SRGB(color2.r, color2.g, color2.b), t);\n    color = LINEAR_TO_SRGB(color);\n    color += (1.0 / 255.0) * gradientNoise(outTexCoord) - (0.5 / 255.0);\n    vec4 texture = texture2D(uMainSampler, outTexCoord);\n    gl_FragColor = vec4(mix(color.rgb, texture.rgb, alpha), 1.0) * texture.a;\n}";
})), ys = /* @__PURE__ */ e(((e, t) => {
	var n = c(), r = vs(), i = Q();
	t.exports = new n({
		Extends: i,
		initialize: function(e) {
			i.call(this, {
				game: e,
				fragShader: r
			}), this.alpha = .2, this.size = 0, this.fromX = 0, this.fromY = 0, this.toX = 0, this.toY = 1, this.glcolor1 = [
				255,
				0,
				0
			], this.glcolor2 = [
				0,
				255,
				0
			];
		},
		onPreRender: function(e, t) {
			e = this.getController(e), this.set1f("alpha", e.alpha, t), this.set1i("size", e.size, t), this.set3fv("color1", e.glcolor1, t), this.set3fv("color2", e.glcolor2, t), this.set2f("positionFrom", e.fromX, e.fromY, t), this.set2f("positionTo", e.toX, e.toY, t);
		}
	});
})), bs = /* @__PURE__ */ e(((e, t) => {
	t.exports = "#define SHADER_NAME PIXELATE_FS\nprecision mediump float;\nuniform sampler2D uMainSampler;\nuniform vec2 resolution;\nuniform float amount;\nvarying vec2 outTexCoord;\nvoid main ()\n{\n    float pixelSize = floor(2.0 + amount);\n    vec2 center = pixelSize * floor(outTexCoord * resolution / pixelSize) + pixelSize * vec2(0.5, 0.5);\n    vec2 corner1 = center + pixelSize * vec2(-0.5, -0.5);\n    vec2 corner2 = center + pixelSize * vec2(+0.5, -0.5);\n    vec2 corner3 = center + pixelSize * vec2(+0.5, +0.5);\n    vec2 corner4 = center + pixelSize * vec2(-0.5, +0.5);\n    vec4 pixel = 0.4 * texture2D(uMainSampler, center / resolution);\n    pixel += 0.15 * texture2D(uMainSampler, corner1 / resolution);\n    pixel += 0.15 * texture2D(uMainSampler, corner2 / resolution);\n    pixel += 0.15 * texture2D(uMainSampler, corner3 / resolution);\n    pixel += 0.15 * texture2D(uMainSampler, corner4 / resolution);\n    gl_FragColor = pixel;\n}";
})), xs = /* @__PURE__ */ e(((e, t) => {
	var n = c(), r = bs(), i = Q();
	t.exports = new n({
		Extends: i,
		initialize: function(e) {
			i.call(this, {
				game: e,
				fragShader: r
			}), this.amount = 1;
		},
		onPreRender: function(e, t, n, r) {
			e = this.getController(e), this.set1f("amount", e.amount, t), n && r && this.set2f("resolution", n, r, t);
		},
		onDraw: function(e) {
			this.set2f("resolution", e.width, e.height), this.bindAndDraw(e);
		}
	});
})), Ss = /* @__PURE__ */ e(((e, t) => {
	t.exports = "#define SHADER_NAME SHADOW_FS\nprecision mediump float;\nuniform sampler2D uMainSampler;\nvarying vec2 outTexCoord;\nuniform vec2 lightPosition;\nuniform vec4 color;\nuniform float decay;\nuniform float power;\nuniform float intensity;\nuniform int samples;\nconst int MAX = 12;\nvoid main ()\n{\n    vec4 texture = texture2D(uMainSampler, outTexCoord);\n    vec2 pc = (lightPosition - outTexCoord) * intensity;\n    float shadow = 0.0;\n    float limit = max(float(MAX), float(samples));\n    for (int i = 0; i < MAX; ++i)\n    {\n        if (i >= samples)\n        {\n            break;\n        }\n        shadow += texture2D(uMainSampler, outTexCoord + float(i) * decay / limit * pc).a * power;\n    }\n    float mask = 1.0 - texture.a;\n    gl_FragColor = mix(texture, color, shadow * mask);\n}";
})), Cs = /* @__PURE__ */ e(((e, t) => {
	var n = c(), r = Ss(), i = Q();
	t.exports = new n({
		Extends: i,
		initialize: function(e) {
			i.call(this, {
				game: e,
				fragShader: r
			}), this.x = 0, this.y = 0, this.decay = .1, this.power = 1, this.glcolor = [
				0,
				0,
				0,
				1
			], this.samples = 6, this.intensity = 1;
		},
		onPreRender: function(e, t) {
			e = this.getController(e);
			var n = e.samples;
			this.set1i("samples", n, t), this.set1f("intensity", e.intensity, t), this.set1f("decay", e.decay, t), this.set1f("power", e.power / n, t), this.set2f("lightPosition", e.x, e.y, t), this.set4fv("color", e.glcolor, t);
		}
	});
})), ws = /* @__PURE__ */ e(((e, t) => {
	t.exports = "#define SHADER_NAME SHINE_FS\nprecision mediump float;\nuniform sampler2D uMainSampler;\nuniform vec2 resolution;\nuniform bool reveal;\nuniform float speed;\nuniform float time;\nuniform float lineWidth;\nuniform float gradient;\nvarying vec2 outTexCoord;\nvoid main ()\n{\n	vec2 uv = gl_FragCoord.xy / resolution.xy;\n    vec4 tex = texture2D(uMainSampler, outTexCoord);\n    vec4 col1 = vec4(0.3, 0.0, 0.0, 1.0);\n    vec4 col2 = vec4(0.85, 0.85, 0.85, 1.0);\n    uv.x = uv.x - mod(time * speed, 2.0) + 0.5;\n    float y = uv.x * gradient;\n    float s = smoothstep(y - lineWidth, y, uv.y) - smoothstep(y, y + lineWidth, uv.y);\n    gl_FragColor = (((s * col1) + (s * col2)) * tex);\n    if (!reveal)\n    {\n        gl_FragColor += tex;\n    }\n}";
})), Ts = /* @__PURE__ */ e(((e, t) => {
	var n = c(), r = ws(), i = Q();
	t.exports = new n({
		Extends: i,
		initialize: function(e) {
			i.call(this, {
				game: e,
				fragShader: r
			}), this.speed = .5, this.lineWidth = .5, this.gradient = 3, this.reveal = !1;
		},
		onPreRender: function(e, t, n, r) {
			e = this.getController(e), this.setTime("time", t), this.set1f("speed", e.speed, t), this.set1f("lineWidth", e.lineWidth, t), this.set1f("gradient", e.gradient, t), this.setBoolean("reveal", e.reveal, t), n && r && this.set2f("resolution", n, r, t);
		},
		onDraw: function(e) {
			this.set2f("resolution", e.width, e.height), this.bindAndDraw(e);
		}
	});
})), Es = /* @__PURE__ */ e(((e, t) => {
	t.exports = "#define SHADER_NAME VIGNETTE_FS\nprecision mediump float;\nuniform sampler2D uMainSampler;\nuniform float radius;\nuniform float strength;\nuniform vec2 position;\nvarying vec2 outTexCoord;\nvoid main ()\n{\n    vec4 col = vec4(1.0);\n    float d = length(outTexCoord - position);\n    if (d <= radius)\n    {\n        float g = d / radius;\n        g = sin(g * 3.14 * strength);\n    	col = vec4(g * g * g);\n    }\n    vec4 texture = texture2D(uMainSampler, outTexCoord);\n    gl_FragColor = texture * (1.0 - col);\n}";
})), Ds = /* @__PURE__ */ e(((e, t) => {
	var n = c(), r = Es(), i = Q();
	t.exports = new n({
		Extends: i,
		initialize: function(e) {
			i.call(this, {
				game: e,
				fragShader: r
			}), this.x = .5, this.y = .5, this.radius = .5, this.strength = .5;
		},
		onPreRender: function(e, t) {
			e = this.getController(e), this.set1f("radius", e.radius, t), this.set1f("strength", e.strength, t), this.set2f("position", e.x, e.y, t);
		}
	});
})), Os = /* @__PURE__ */ e(((e, t) => {
	t.exports = "#define SHADER_NAME WIPE_FS\nprecision mediump float;\nuniform sampler2D uMainSampler;\nuniform vec4 config;\nuniform bool reveal;\nvarying vec2 outTexCoord;\nvoid main ()\n{\n    vec2 uv = outTexCoord;\n    vec4 color0;\n    vec4 color1;\n    if (reveal)\n    {\n        color0 = vec4(0);\n        color1 = texture2D(uMainSampler, uv);\n    }\n    else\n    {\n        color0 = texture2D(uMainSampler, uv);\n        color1 = vec4(0);\n    }\n    float distance = config.x;\n    float width = config.y;\n    float direction = config.z;\n    float axis = uv.x;\n    if (config.w == 1.0)\n    {\n        axis = uv.y;\n    }\n    float adjust = mix(width, -width, distance);\n    float value = smoothstep(distance - width, distance + width, abs(direction - axis) + adjust);\n    gl_FragColor = mix(color1, color0, value);\n}";
})), ks = /* @__PURE__ */ e(((e, t) => {
	var n = c(), r = Os(), i = Q();
	t.exports = new n({
		Extends: i,
		initialize: function(e) {
			i.call(this, {
				game: e,
				fragShader: r
			}), this.progress = 0, this.wipeWidth = .1, this.direction = 0, this.axis = 0, this.reveal = !1;
		},
		onPreRender: function(e, t) {
			e = this.getController(e);
			var n = e.progress, r = e.wipeWidth, i = e.direction, a = e.axis;
			this.set4f("config", n, r, i, a, t), this.setBoolean("reveal", e.reveal, t);
		}
	});
})), As = /* @__PURE__ */ e(((e, t) => {
	t.exports = {
		Barrel: ns(),
		Bloom: is(),
		Blur: cs(),
		Bokeh: us(),
		Circle: fs(),
		ColorMatrix: ps(),
		Displacement: hs(),
		Glow: _s(),
		Gradient: ys(),
		Pixelate: xs(),
		Shadow: Cs(),
		Shine: Ts(),
		Vignette: Ds(),
		Wipe: ks()
	};
})), js = /* @__PURE__ */ e(((e, t) => {
	t.exports = "#define SHADER_NAME PHASER_COLORMATRIX_FS\nprecision mediump float;\nuniform sampler2D uMainSampler;\nuniform float uColorMatrix[20];\nuniform float uAlpha;\nvarying vec2 outTexCoord;\nvoid main ()\n{\n    vec4 c = texture2D(uMainSampler, outTexCoord);\n    if (uAlpha == 0.0)\n    {\n        gl_FragColor = c;\n        return;\n    }\n    if (c.a > 0.0)\n    {\n        c.rgb /= c.a;\n    }\n    vec4 result;\n    result.r = (uColorMatrix[0] * c.r) + (uColorMatrix[1] * c.g) + (uColorMatrix[2] * c.b) + (uColorMatrix[3] * c.a) + uColorMatrix[4];\n    result.g = (uColorMatrix[5] * c.r) + (uColorMatrix[6] * c.g) + (uColorMatrix[7] * c.b) + (uColorMatrix[8] * c.a) + uColorMatrix[9];\n    result.b = (uColorMatrix[10] * c.r) + (uColorMatrix[11] * c.g) + (uColorMatrix[12] * c.b) + (uColorMatrix[13] * c.a) + uColorMatrix[14];\n    result.a = (uColorMatrix[15] * c.r) + (uColorMatrix[16] * c.g) + (uColorMatrix[17] * c.b) + (uColorMatrix[18] * c.a) + uColorMatrix[19];\n    vec3 rgb = mix(c.rgb, result.rgb, uAlpha);\n    rgb *= result.a;\n    gl_FragColor = vec4(rgb, result.a);\n}";
})), Ms = /* @__PURE__ */ e(((e, t) => {
	function n(e, t, n) {
		n ||= 2;
		var i = t && t.length, o = i ? t[0] * n : e.length, s = r(e, 0, o, n, !0), c = [];
		if (!s || s.next === s.prev) return c;
		var l, d, f, p, m, h, g;
		if (i && (s = u(e, t, s, n)), e.length > 80 * n) {
			l = f = e[0], d = p = e[1];
			for (var _ = n; _ < o; _ += n) m = e[_], h = e[_ + 1], m < l && (l = m), h < d && (d = h), m > f && (f = m), h > p && (p = h);
			g = Math.max(f - l, p - d), g = g === 0 ? 0 : 32767 / g;
		}
		return a(s, c, n, l, d, g, 0), c;
	}
	function r(e, t, n, r, i) {
		var a, o;
		if (i === N(e, t, n, r) > 0) for (a = t; a < n; a += r) o = A(a, e[a], e[a + 1], o);
		else for (a = n - r; a >= t; a -= r) o = A(a, e[a], e[a + 1], o);
		return o && S(o, o.next) && (j(o), o = o.next), o;
	}
	function i(e, t) {
		if (!e) return e;
		t ||= e;
		var n = e, r;
		do
			if (r = !1, !n.steiner && (S(n, n.next) || x(n.prev, n, n.next) === 0)) {
				if (j(n), n = t = n.prev, n === n.next) break;
				r = !0;
			} else n = n.next;
		while (r || n !== t);
		return t;
	}
	function a(e, t, n, r, u, d, f) {
		if (e) {
			!f && d && h(e, r, u, d);
			for (var p = e, m, g; e.prev !== e.next;) if (m = e.prev, g = e.next, d ? s(e, r, u, d) : o(e)) t.push(m.i / n | 0), t.push(e.i / n | 0), t.push(g.i / n | 0), j(e), e = g.next, p = g.next;
			else if (e = g, e === p) {
				f ? f === 1 ? (e = c(i(e), t, n), a(e, t, n, r, u, d, 2)) : f === 2 && l(e, t, n, r, u, d) : a(i(e), t, n, r, u, d, 1);
				break;
			}
		}
	}
	function o(e) {
		var t = e.prev, n = e, r = e.next;
		if (x(t, n, r) >= 0) return !1;
		for (var i = t.x, a = n.x, o = r.x, s = t.y, c = n.y, l = r.y, u = i < a ? i < o ? i : o : a < o ? a : o, d = s < c ? s < l ? s : l : c < l ? c : l, f = i > a ? i > o ? i : o : a > o ? a : o, p = s > c ? s > l ? s : l : c > l ? c : l, m = r.next; m !== t;) {
			if (m.x >= u && m.x <= f && m.y >= d && m.y <= p && y(i, s, a, c, o, l, m.x, m.y) && x(m.prev, m, m.next) >= 0) return !1;
			m = m.next;
		}
		return !0;
	}
	function s(e, t, n, r) {
		var i = e.prev, a = e, o = e.next;
		if (x(i, a, o) >= 0) return !1;
		for (var s = i.x, c = a.x, l = o.x, u = i.y, d = a.y, f = o.y, p = s < c ? s < l ? s : l : c < l ? c : l, m = u < d ? u < f ? u : f : d < f ? d : f, h = s > c ? s > l ? s : l : c > l ? c : l, g = u > d ? u > f ? u : f : d > f ? d : f, v = _(p, m, t, n, r), b = _(h, g, t, n, r), S = e.prevZ, C = e.nextZ; S && S.z >= v && C && C.z <= b;) {
			if (S.x >= p && S.x <= h && S.y >= m && S.y <= g && S !== i && S !== o && y(s, u, c, d, l, f, S.x, S.y) && x(S.prev, S, S.next) >= 0 || (S = S.prevZ, C.x >= p && C.x <= h && C.y >= m && C.y <= g && C !== i && C !== o && y(s, u, c, d, l, f, C.x, C.y) && x(C.prev, C, C.next) >= 0)) return !1;
			C = C.nextZ;
		}
		for (; S && S.z >= v;) {
			if (S.x >= p && S.x <= h && S.y >= m && S.y <= g && S !== i && S !== o && y(s, u, c, d, l, f, S.x, S.y) && x(S.prev, S, S.next) >= 0) return !1;
			S = S.prevZ;
		}
		for (; C && C.z <= b;) {
			if (C.x >= p && C.x <= h && C.y >= m && C.y <= g && C !== i && C !== o && y(s, u, c, d, l, f, C.x, C.y) && x(C.prev, C, C.next) >= 0) return !1;
			C = C.nextZ;
		}
		return !0;
	}
	function c(e, t, n) {
		var r = e;
		do {
			var a = r.prev, o = r.next.next;
			!S(a, o) && C(a, r, r.next, o) && D(a, o) && D(o, a) && (t.push(a.i / n | 0), t.push(r.i / n | 0), t.push(o.i / n | 0), j(r), j(r.next), r = e = o), r = r.next;
		} while (r !== e);
		return i(r);
	}
	function l(e, t, n, r, o, s) {
		var c = e;
		do {
			for (var l = c.next.next; l !== c.prev;) {
				if (c.i !== l.i && b(c, l)) {
					var u = k(c, l);
					c = i(c, c.next), u = i(u, u.next), a(c, t, n, r, o, s, 0), a(u, t, n, r, o, s, 0);
					return;
				}
				l = l.next;
			}
			c = c.next;
		} while (c !== e);
	}
	function u(e, t, n, i) {
		for (var a = [], o = 0, s = t.length, c, l, u; o < s; o++) c = t[o] * i, l = o < s - 1 ? t[o + 1] * i : e.length, u = r(e, c, l, i, !1), u === u.next && (u.steiner = !0), a.push(v(u));
		for (a.sort(d), o = 0; o < a.length; o++) n = f(a[o], n);
		return n;
	}
	function d(e, t) {
		return e.x - t.x;
	}
	function f(e, t) {
		var n = p(e, t);
		if (!n) return t;
		var r = k(n, e);
		return i(r, r.next), i(n, n.next);
	}
	function p(e, t) {
		var n = t, r = e.x, i = e.y, a = -Infinity, o;
		do {
			if (i <= n.y && i >= n.next.y && n.next.y !== n.y) {
				var s = n.x + (i - n.y) * (n.next.x - n.x) / (n.next.y - n.y);
				if (s <= r && s > a && (a = s, o = n.x < n.next.x ? n : n.next, s === r)) return o;
			}
			n = n.next;
		} while (n !== t);
		if (!o) return null;
		var c = o, l = o.x, u = o.y, d = Infinity, f;
		n = o;
		do
			r >= n.x && n.x >= l && r !== n.x && y(i < u ? r : a, i, l, u, i < u ? a : r, i, n.x, n.y) && (f = Math.abs(i - n.y) / (r - n.x), D(n, e) && (f < d || f === d && (n.x > o.x || n.x === o.x && m(o, n))) && (o = n, d = f)), n = n.next;
		while (n !== c);
		return o;
	}
	function m(e, t) {
		return x(e.prev, e, t.prev) < 0 && x(t.next, e, e.next) < 0;
	}
	function h(e, t, n, r) {
		var i = e;
		do
			i.z === 0 && (i.z = _(i.x, i.y, t, n, r)), i.prevZ = i.prev, i.nextZ = i.next, i = i.next;
		while (i !== e);
		i.prevZ.nextZ = null, i.prevZ = null, g(i);
	}
	function g(e) {
		var t, n, r, i, a, o, s, c, l = 1;
		do {
			for (n = e, e = null, a = null, o = 0; n;) {
				for (o++, r = n, s = 0, t = 0; t < l && (s++, r = r.nextZ, r); t++);
				for (c = l; s > 0 || c > 0 && r;) s !== 0 && (c === 0 || !r || n.z <= r.z) ? (i = n, n = n.nextZ, s--) : (i = r, r = r.nextZ, c--), a ? a.nextZ = i : e = i, i.prevZ = a, a = i;
				n = r;
			}
			a.nextZ = null, l *= 2;
		} while (o > 1);
		return e;
	}
	function _(e, t, n, r, i) {
		return e = (e - n) * i | 0, t = (t - r) * i | 0, e = (e | e << 8) & 16711935, e = (e | e << 4) & 252645135, e = (e | e << 2) & 858993459, e = (e | e << 1) & 1431655765, t = (t | t << 8) & 16711935, t = (t | t << 4) & 252645135, t = (t | t << 2) & 858993459, t = (t | t << 1) & 1431655765, e | t << 1;
	}
	function v(e) {
		var t = e, n = e;
		do
			(t.x < n.x || t.x === n.x && t.y < n.y) && (n = t), t = t.next;
		while (t !== e);
		return n;
	}
	function y(e, t, n, r, i, a, o, s) {
		return (i - o) * (t - s) >= (e - o) * (a - s) && (e - o) * (r - s) >= (n - o) * (t - s) && (n - o) * (a - s) >= (i - o) * (r - s);
	}
	function b(e, t) {
		return e.next.i !== t.i && e.prev.i !== t.i && !E(e, t) && (D(e, t) && D(t, e) && O(e, t) && (x(e.prev, e, t.prev) || x(e, t.prev, t)) || S(e, t) && x(e.prev, e, e.next) > 0 && x(t.prev, t, t.next) > 0);
	}
	function x(e, t, n) {
		return (t.y - e.y) * (n.x - t.x) - (t.x - e.x) * (n.y - t.y);
	}
	function S(e, t) {
		return e.x === t.x && e.y === t.y;
	}
	function C(e, t, n, r) {
		var i = T(x(e, t, n)), a = T(x(e, t, r)), o = T(x(n, r, e)), s = T(x(n, r, t));
		return !!(i !== a && o !== s || i === 0 && w(e, n, t) || a === 0 && w(e, r, t) || o === 0 && w(n, e, r) || s === 0 && w(n, t, r));
	}
	function w(e, t, n) {
		return t.x <= Math.max(e.x, n.x) && t.x >= Math.min(e.x, n.x) && t.y <= Math.max(e.y, n.y) && t.y >= Math.min(e.y, n.y);
	}
	function T(e) {
		return e > 0 ? 1 : e < 0 ? -1 : 0;
	}
	function E(e, t) {
		var n = e;
		do {
			if (n.i !== e.i && n.next.i !== e.i && n.i !== t.i && n.next.i !== t.i && C(n, n.next, e, t)) return !0;
			n = n.next;
		} while (n !== e);
		return !1;
	}
	function D(e, t) {
		return x(e.prev, e, e.next) < 0 ? x(e, t, e.next) >= 0 && x(e, e.prev, t) >= 0 : x(e, t, e.prev) < 0 || x(e, e.next, t) < 0;
	}
	function O(e, t) {
		var n = e, r = !1, i = (e.x + t.x) / 2, a = (e.y + t.y) / 2;
		do
			n.y > a != n.next.y > a && n.next.y !== n.y && i < (n.next.x - n.x) * (a - n.y) / (n.next.y - n.y) + n.x && (r = !r), n = n.next;
		while (n !== e);
		return r;
	}
	function k(e, t) {
		var n = new M(e.i, e.x, e.y), r = new M(t.i, t.x, t.y), i = e.next, a = t.prev;
		return e.next = t, t.prev = e, n.next = i, i.prev = n, r.next = n, n.prev = r, a.next = r, r.prev = a, r;
	}
	function A(e, t, n, r) {
		var i = new M(e, t, n);
		return r ? (i.next = r.next, i.prev = r, r.next.prev = i, r.next = i) : (i.prev = i, i.next = i), i;
	}
	function j(e) {
		e.next.prev = e.prev, e.prev.next = e.next, e.prevZ && (e.prevZ.nextZ = e.nextZ), e.nextZ && (e.nextZ.prevZ = e.prevZ);
	}
	function M(e, t, n) {
		this.i = e, this.x = t, this.y = n, this.prev = null, this.next = null, this.z = 0, this.prevZ = null, this.nextZ = null, this.steiner = !1;
	}
	n.deviation = function(e, t, n, r) {
		var i = t && t.length, a = i ? t[0] * n : e.length, o = Math.abs(N(e, 0, a, n));
		if (i) for (var s = 0, c = t.length; s < c; s++) {
			var l = t[s] * n, u = s < c - 1 ? t[s + 1] * n : e.length;
			o -= Math.abs(N(e, l, u, n));
		}
		var d = 0;
		for (s = 0; s < r.length; s += 3) {
			var f = r[s] * n, p = r[s + 1] * n, m = r[s + 2] * n;
			d += Math.abs((e[f] - e[m]) * (e[p + 1] - e[f + 1]) - (e[f] - e[p]) * (e[m + 1] - e[f + 1]));
		}
		return o === 0 && d === 0 ? 0 : Math.abs((d - o) / o);
	};
	function N(e, t, n, r) {
		for (var i = 0, a = t, o = n - r; a < n; a += r) i += (e[o] - e[a]) * (e[a + 1] + e[o + 1]), o = a;
		return i;
	}
	n.flatten = function(e) {
		for (var t = e[0][0].length, n = {
			vertices: [],
			holes: [],
			dimensions: t
		}, r = 0, i = 0; i < e.length; i++) {
			for (var a = 0; a < e[i].length; a++) for (var o = 0; o < t; o++) n.vertices.push(e[i][a][o]);
			i > 0 && (r += e[i - 1].length, n.holes.push(r));
		}
		return n;
	}, t.exports = n;
})), Ns = /* @__PURE__ */ e(((e, t) => {
	t.exports = "#define SHADER_NAME PHASER_MULTI_FS\n#ifdef GL_FRAGMENT_PRECISION_HIGH\nprecision highp float;\n#else\nprecision mediump float;\n#endif\nuniform sampler2D uMainSampler[%count%];\nvarying vec2 outTexCoord;\nvarying float outTexId;\nvarying float outTintEffect;\nvarying vec4 outTint;\nvoid main ()\n{\n    vec4 texture;\n    %forloop%\n    vec4 texel = vec4(outTint.bgr * outTint.a, outTint.a);\n    vec4 color = texture * texel;\n    if (outTintEffect == 1.0)\n    {\n        color.rgb = mix(texture.rgb, outTint.bgr * outTint.a, texture.a);\n    }\n    else if (outTintEffect == 2.0)\n    {\n        color = texel;\n    }\n    gl_FragColor = color;\n}";
})), Ps = /* @__PURE__ */ e(((e, t) => {
	t.exports = "#define SHADER_NAME PHASER_MULTI_VS\nprecision mediump float;\nuniform mat4 uProjectionMatrix;\nuniform vec2 uResolution;\nattribute vec2 inPosition;\nattribute vec2 inTexCoord;\nattribute float inTexId;\nattribute float inTintEffect;\nattribute vec4 inTint;\nvarying vec2 outTexCoord;\nvarying float outTexId;\nvarying float outTintEffect;\nvarying vec4 outTint;\nvoid main ()\n{\n    gl_Position = uProjectionMatrix * vec4(inPosition, 1.0, 1.0);\n    outTexCoord = inTexCoord;\n    outTexId = inTexId;\n    outTint = inTint;\n    outTintEffect = inTintEffect;\n}";
})), Fs = /* @__PURE__ */ e(((e, t) => {
	var n = c(), r = Ms(), i = V(), a = Ns(), o = Ps(), s = Wn(), l = Z(), u = Vo(), d = Zo();
	t.exports = new n({
		Extends: d,
		initialize: function(e) {
			var t = e.game.renderer, n = i(e, "fragShader", a);
			e.fragShader = l.parseFragmentShaderMaxTextures(n, t.maxTextures), e.vertShader = i(e, "vertShader", o), e.attributes = i(e, "attributes", [
				{
					name: "inPosition",
					size: 2
				},
				{
					name: "inTexCoord",
					size: 2
				},
				{ name: "inTexId" },
				{ name: "inTintEffect" },
				{
					name: "inTint",
					size: 4,
					type: u.UNSIGNED_BYTE,
					normalized: !0
				}
			]), e.resizeUniform = "uResolution", d.call(this, e), this._tempMatrix1 = new s(), this._tempMatrix2 = new s(), this._tempMatrix3 = new s(), this.calcMatrix = new s(), this.tempTriangle = [
				{
					x: 0,
					y: 0,
					width: 0
				},
				{
					x: 0,
					y: 0,
					width: 0
				},
				{
					x: 0,
					y: 0,
					width: 0
				},
				{
					x: 0,
					y: 0,
					width: 0
				}
			], this.strokeTint = {
				TL: 0,
				TR: 0,
				BL: 0,
				BR: 0
			}, this.fillTint = {
				TL: 0,
				TR: 0,
				BL: 0,
				BR: 0
			}, this.currentFrame = {
				u0: 0,
				v0: 0,
				u1: 1,
				v1: 1
			}, this.firstQuad = [
				0,
				0,
				0,
				0,
				0
			], this.prevQuad = [
				0,
				0,
				0,
				0,
				0
			], this.polygonCache = [];
		},
		boot: function() {
			d.prototype.boot.call(this);
			var e = this.renderer;
			this.set1iv("uMainSampler", e.textureIndexes), this.set2f("uResolution", e.width, e.height);
		},
		batchSprite: function(e, t, n) {
			this.manager.set(this, e);
			var r = this._tempMatrix1, i = this._tempMatrix2, a = this._tempMatrix3, o = e.frame, s = o.glTexture, c = o.u0, u = o.v0, d = o.u1, f = o.v1, p = o.x, m = o.y, h = o.cutWidth, g = o.cutHeight, _ = o.customPivot, v = e.displayOriginX, y = e.displayOriginY, b = -v + p, x = -y + m;
			if (e.isCropped) {
				var S = e._crop;
				(S.flipX !== e.flipX || S.flipY !== e.flipY) && o.updateCropUVs(S, e.flipX, e.flipY), c = S.u0, u = S.v0, d = S.u1, f = S.v1, h = S.width, g = S.height, p = S.x, m = S.y, b = -v + p, x = -y + m;
			}
			var C = 1, w = 1;
			e.flipX && (_ || (b += -o.realWidth + v * 2), C = -1), e.flipY && (_ || (x += -o.realHeight + y * 2), w = -1);
			var T = e.x, E = e.y;
			t.roundPixels && (T = Math.floor(T), E = Math.floor(E)), i.applyITRS(T, E, e.rotation, e.scaleX * C, e.scaleY * w), r.copyFrom(t.matrix), n ? (r.multiplyWithOffset(n, -t.scrollX * e.scrollFactorX, -t.scrollY * e.scrollFactorY), i.e = T, i.f = E) : (i.e -= t.scrollX * e.scrollFactorX, i.f -= t.scrollY * e.scrollFactorY), r.multiply(i, a);
			var D = a.setQuad(b, x, b + h, x + g, t.renderRoundPixels), O = l.getTintAppendFloatAlpha, k = t.alpha, A = O(e.tintTopLeft, k * e._alphaTL), j = O(e.tintTopRight, k * e._alphaTR), M = O(e.tintBottomLeft, k * e._alphaBL), N = O(e.tintBottomRight, k * e._alphaBR);
			this.shouldFlush(6) && this.flush();
			var P = this.setGameObject(e, o);
			this.manager.preBatch(e), this.batchQuad(e, D[0], D[1], D[2], D[3], D[4], D[5], D[6], D[7], c, u, d, f, A, j, M, N, e.tintFill, s, P), this.manager.postBatch(e);
		},
		batchTexture: function(e, t, n, r, i, a, o, s, c, l, u, d, f, p, m, h, g, _, v, y, b, x, S, C, w, T, E, D, O, k, A, j, M) {
			M === void 0 && (M = !1), this.manager.set(this, e);
			var N = this._tempMatrix1, P = this._tempMatrix2, F = this._tempMatrix3, ee = _ / n + E, te = v / r + D, ne = (_ + y) / n + E, I = (v + b) / r + D, L = o, R = s, z = -h, re = -g;
			if (e.isCropped) {
				var B = e._crop, V = B.width, H = B.height;
				L = V, R = H, o = V, s = H, _ = B.x, v = B.y;
				var ie = _, ae = v;
				d && (ie = y - B.x - V), f && (ae = b - B.y - H), ee = ie / n + E, te = ae / r + D, ne = (ie + V) / n + E, I = (ae + H) / r + D, z = -h + _, re = -g + v;
			}
			f ^= !A && t.isRenderTexture ? 1 : 0, d && (L *= -1, z += o), f && (R *= -1, re += s), O.roundPixels && (i = Math.floor(i), a = Math.floor(a)), P.applyITRS(i, a, u, c, l), N.copyFrom(O.matrix), k ? (N.multiplyWithOffset(k, -O.scrollX * p, -O.scrollY * m), P.e = i, P.f = a) : (P.e -= O.scrollX * p, P.f -= O.scrollY * m), N.multiply(P, F);
			var oe = F.setQuad(z, re, z + L, re + R, O.renderRoundPixels);
			j ??= this.setTexture2D(t), e && !M && this.manager.preBatch(e), this.batchQuad(e, oe[0], oe[1], oe[2], oe[3], oe[4], oe[5], oe[6], oe[7], ee, te, ne, I, x, S, C, w, T, t, j), e && !M && this.manager.postBatch(e);
		},
		batchTextureFrame: function(e, t, n, r, i, a, o) {
			this.manager.set(this);
			var s = this._tempMatrix1.copyFrom(a), c = this._tempMatrix2;
			o ? s.multiply(o, c) : c = s;
			var u = c.setQuad(t, n, t + e.width, n + e.height), d = this.setTexture2D(e.source.glTexture);
			r = l.getTintAppendFloatAlpha(r, i), this.batchQuad(null, u[0], u[1], u[2], u[3], u[4], u[5], u[6], u[7], e.u0, e.v0, e.u1, e.v1, r, r, r, r, 0, e.glTexture, d);
		},
		batchFillRect: function(e, t, n, r, i, a) {
			this.renderer.pipelines.set(this);
			var o = this.calcMatrix;
			a && a.multiply(i, o);
			var s = o.setQuad(e, t, e + n, t + r), c = this.fillTint;
			this.batchQuad(null, s[0], s[1], s[2], s[3], s[4], s[5], s[6], s[7], 0, 0, 1, 1, c.TL, c.TR, c.BL, c.BR, 2);
		},
		batchFillTriangle: function(e, t, n, r, i, a, o, s) {
			this.renderer.pipelines.set(this);
			var c = this.calcMatrix;
			s && s.multiply(o, c);
			var l = c.getX(e, t), u = c.getY(e, t), d = c.getX(n, r), f = c.getY(n, r), p = c.getX(i, a), m = c.getY(i, a), h = this.fillTint;
			this.batchTri(null, l, u, d, f, p, m, 0, 0, 1, 1, h.TL, h.TR, h.BL, 2);
		},
		batchStrokeTriangle: function(e, t, n, r, i, a, o, s, c) {
			var l = this.tempTriangle;
			l[0].x = e, l[0].y = t, l[0].width = o, l[1].x = n, l[1].y = r, l[1].width = o, l[2].x = i, l[2].y = a, l[2].width = o, l[3].x = e, l[3].y = t, l[3].width = o, this.batchStrokePath(l, o, !1, s, c);
		},
		batchFillPath: function(e, t, n) {
			this.renderer.pipelines.set(this);
			var i = this.calcMatrix;
			n && n.multiply(t, i);
			for (var a = e.length, o = this.polygonCache, s, c, l = this.fillTint.TL, u = this.fillTint.TR, d = this.fillTint.BL, f = 0; f < a; ++f) c = e[f], o.push(c.x, c.y);
			s = r(o), a = s.length;
			for (var p = 0; p < a; p += 3) {
				var m = s[p + 0] * 2, h = s[p + 1] * 2, g = s[p + 2] * 2, _ = o[m + 0], v = o[m + 1], y = o[h + 0], b = o[h + 1], x = o[g + 0], S = o[g + 1], C = i.getX(_, v), w = i.getY(_, v), T = i.getX(y, b), E = i.getY(y, b), D = i.getX(x, S), O = i.getY(x, S);
				this.batchTri(null, C, w, T, E, D, O, 0, 0, 1, 1, l, u, d, 2);
			}
			o.length = 0;
		},
		batchStrokePath: function(e, t, n, r, i) {
			this.renderer.pipelines.set(this), this.prevQuad[4] = 0, this.firstQuad[4] = 0;
			for (var a = e.length - 1, o = 0; o < a; o++) {
				var s = e[o], c = e[o + 1];
				this.batchLine(s.x, s.y, c.x, c.y, s.width / 2, c.width / 2, t, o, !n && o === a - 1, r, i);
			}
		},
		batchLine: function(e, t, n, r, i, a, o, s, c, l, u) {
			this.renderer.pipelines.set(this);
			var d = this.calcMatrix;
			u && u.multiply(l, d);
			var f = n - e, p = r - t, m = Math.sqrt(f * f + p * p);
			if (m !== 0) {
				var h = i * (r - t) / m, g = i * (e - n) / m, _ = a * (r - t) / m, v = a * (e - n) / m, y = n - _, b = r - v, x = e - h, S = t - g, C = n + _, w = r + v, T = e + h, E = t + g, D = d.getX(y, b), O = d.getY(y, b), k = d.getX(x, S), A = d.getY(x, S), j = d.getX(C, w), M = d.getY(C, w), N = d.getX(T, E), P = d.getY(T, E), F = this.strokeTint, ee = F.TL, te = F.TR, ne = F.BL, I = F.BR;
				if (this.batchQuad(null, N, P, k, A, D, O, j, M, 0, 0, 1, 1, ee, te, ne, I, 2), !(o <= 2)) {
					var L = this.prevQuad, R = this.firstQuad;
					s > 0 && L[4] ? this.batchQuad(null, N, P, k, A, L[0], L[1], L[2], L[3], 0, 0, 1, 1, ee, te, ne, I, 2) : (R[0] = N, R[1] = P, R[2] = k, R[3] = A, R[4] = 1), c && R[4] ? this.batchQuad(null, D, O, j, M, R[0], R[1], R[2], R[3], 0, 0, 1, 1, ee, te, ne, I, 2) : (L[0] = D, L[1] = O, L[2] = j, L[3] = M, L[4] = 1);
				}
			}
		},
		destroy: function() {
			return this._tempMatrix1.destroy(), this._tempMatrix2.destroy(), this._tempMatrix3.destroy(), this._tempMatrix1 = null, this._tempMatrix1 = null, this._tempMatrix1 = null, d.prototype.destroy.call(this), this;
		}
	});
})), Is = /* @__PURE__ */ e(((e, t) => {
	t.exports = "#define SHADER_NAME PHASER_SINGLE_FS\n#ifdef GL_FRAGMENT_PRECISION_HIGH\nprecision highp float;\n#else\nprecision mediump float;\n#endif\nuniform sampler2D uMainSampler;\nvarying vec2 outTexCoord;\nvarying float outTintEffect;\nvarying vec4 outTint;\nvoid main ()\n{\n    vec4 texture = texture2D(uMainSampler, outTexCoord);\n    vec4 texel = vec4(outTint.bgr * outTint.a, outTint.a);\n    vec4 color = texture * texel;\n    if (outTintEffect == 1.0)\n    {\n        color.rgb = mix(texture.rgb, outTint.bgr * outTint.a, texture.a);\n    }\n    else if (outTintEffect == 2.0)\n    {\n        color = texel;\n    }\n    gl_FragColor = color;\n}";
})), Ls = /* @__PURE__ */ e(((e, t) => {
	t.exports = "#define SHADER_NAME PHASER_SINGLE_VS\nprecision mediump float;\nuniform mat4 uProjectionMatrix;\nuniform vec2 uResolution;\nattribute vec2 inPosition;\nattribute vec2 inTexCoord;\nattribute float inTexId;\nattribute float inTintEffect;\nattribute vec4 inTint;\nvarying vec2 outTexCoord;\nvarying float outTintEffect;\nvarying vec4 outTint;\nvoid main ()\n{\n    gl_Position = uProjectionMatrix * vec4(inPosition, 1.0, 1.0);\n    outTexCoord = inTexCoord;\n    outTint = inTint;\n    outTintEffect = inTintEffect;\n}";
})), Rs = /* @__PURE__ */ e(((e, t) => {
	var r = n(), i = kr(), a = c(), o = js(), s = V(), l = Fs(), u = es(), d = en(), f = Ro(), p = Is(), m = Ls(), h = Zo();
	t.exports = new a({
		Extends: l,
		initialize: function(e) {
			var t = s(e, "fragShader", u), n = s(e, "vertShader", m), r = s(e, "drawShader", u), i = [
				{
					name: "DrawSprite",
					fragShader: p,
					vertShader: m
				},
				{
					name: "CopySprite",
					fragShader: t,
					vertShader: n
				},
				{
					name: "DrawGame",
					fragShader: r,
					vertShader: m
				},
				{
					name: "ColorMatrix",
					fragShader: o
				}
			], a = s(e, "shaders", []);
			e.shaders = i.concat(a), e.vertShader ||= n, e.batchSize = 1, l.call(this, e), this.isPreFX = !0, this.customMainSampler = null, this.drawSpriteShader, this.copyShader, this.gameShader, this.colorMatrixShader, this.quadVertexData, this.quadVertexBuffer, this.quadVertexViewF32, this.spriteBounds = new d(), this.targetBounds = new d(), this.fsTarget, this.tempSprite, this.renderer.isBooted && (this.manager = this.renderer.pipelines, this.boot());
		},
		boot: function() {
			h.prototype.boot.call(this);
			var e = this.shaders, t = this.renderer;
			this.drawSpriteShader = e[0], this.copyShader = e[1], this.gameShader = e[2], this.colorMatrixShader = e[3], this.fsTarget = new f(t, t.width, t.height, 1, 0, !0, !0), this.renderTargets = this.manager.renderTargets.concat(this.fsTarget);
			var n = /* @__PURE__ */ new ArrayBuffer(168);
			this.quadVertexData = n, this.quadVertexViewF32 = new Float32Array(n), this.quadVertexBuffer = t.createVertexBuffer(n, this.gl.STATIC_DRAW), this.onResize(t.width, t.height), this.currentShader = this.copyShader, this.set2f("uResolution", t.width, t.height);
		},
		onResize: function(e, t) {
			var n = this.quadVertexViewF32;
			n[1] = t, n[22] = t, n[14] = e, n[28] = e, n[35] = e, n[36] = t;
		},
		batchQuad: function(e, t, n, r, a, o, s, c, l, u, d, f, p, m, h, g, _, v, y) {
			var b = Math.min(t, r, o, c), x = Math.min(n, a, s, l), S = Math.max(t, r, o, c), C = Math.max(n, a, s, l), w = S - b, T = C - x, E = this.spriteBounds.setTo(b, x, w, T), D = e ? e.preFX.padding : 0, O = w + D * 2, k = T + D * 2, A = Math.abs(Math.max(O, k)), j = this.manager.getRenderTarget(A), M = this.targetBounds.setTo(0, 0, j.width, j.height);
			i(M, Math.round(E.centerX), Math.round(E.centerY)), this.tempSprite = e;
			var N = this.gl, P = this.renderer;
			P.clearStencilMask(), this.setShader(this.drawSpriteShader), this.set1i("uMainSampler", 0), this.set2f("uResolution", P.width, P.height), this.flipProjectionMatrix(!0), e && (this.onDrawSprite(e, j), e.preFX.onFX(this));
			var F = this.fsTarget;
			return this.flush(), N.viewport(0, 0, P.width, P.height), N.bindFramebuffer(N.FRAMEBUFFER, F.framebuffer.webGLFramebuffer), N.framebufferTexture2D(N.FRAMEBUFFER, N.COLOR_ATTACHMENT0, N.TEXTURE_2D, F.texture.webGLTexture, 0), N.clearColor(0, 0, 0, 0), N.clear(N.COLOR_BUFFER_BIT), this.setTexture2D(y), this.batchVert(t, n, u, d, 0, v, m), this.batchVert(r, a, u, p, 0, v, g), this.batchVert(o, s, f, p, 0, v, _), this.batchVert(t, n, u, d, 0, v, m), this.batchVert(o, s, f, p, 0, v, _), this.batchVert(c, l, f, d, 0, v, h), this.flush(), this.flipProjectionMatrix(!1), N.activeTexture(N.TEXTURE0), N.bindTexture(N.TEXTURE_2D, j.texture.webGLTexture), N.copyTexSubImage2D(N.TEXTURE_2D, 0, 0, 0, M.x, M.y, M.width, M.height), N.bindFramebuffer(N.FRAMEBUFFER, null), N.bindTexture(N.TEXTURE_2D, null), this.onBatch(e), this.currentShader = this.copyShader, this.onDraw(j, this.manager.getSwapRenderTarget(), this.manager.getAltSwapRenderTarget()), !0;
		},
		onDrawSprite: function() {},
		onCopySprite: function() {},
		copySprite: function(e, t, n, i, a, o, s) {
			n === void 0 && (n = !0), i === void 0 && (i = !0), a === void 0 && (a = !1), s === void 0 && (s = this.copyShader);
			var c = this.gl, l = this.tempSprite;
			o && (s = this.colorMatrixShader), this.currentShader = s;
			var u = this.setVertexBuffer(this.quadVertexBuffer);
			s.bind(u, !1);
			var d = this.renderer;
			if (this.set1i("uMainSampler", 0), this.set2f("uResolution", d.width, d.height), l.preFX.onFXCopy(this), this.onCopySprite(e, t, l), o && (this.set1fv("uColorMatrix", o.getData()), this.set1f("uAlpha", o.alpha)), c.activeTexture(c.TEXTURE0), c.bindTexture(c.TEXTURE_2D, e.texture.webGLTexture), e.height > t.height) c.viewport(0, 0, e.width, e.height), this.setTargetUVs(e, t);
			else {
				var f = t.height - e.height;
				c.viewport(0, f, e.width, e.height), this.resetUVs();
			}
			if (c.bindFramebuffer(c.FRAMEBUFFER, t.framebuffer.webGLFramebuffer), c.framebufferTexture2D(c.FRAMEBUFFER, c.COLOR_ATTACHMENT0, c.TEXTURE_2D, t.texture.webGLTexture, 0), n && (c.clearColor(0, 0, 0, Number(!i)), c.clear(c.COLOR_BUFFER_BIT)), a) {
				var p = this.renderer.currentBlendMode;
				this.renderer.setBlendMode(r.ERASE);
			}
			c.bufferData(c.ARRAY_BUFFER, this.quadVertexData, c.STATIC_DRAW), c.drawArrays(c.TRIANGLES, 0, 6), a && this.renderer.setBlendMode(p), c.bindFramebuffer(c.FRAMEBUFFER, null);
		},
		copy: function(e, t) {
			var n = this.gl;
			this.set1i("uMainSampler", 0), n.activeTexture(n.TEXTURE0), n.bindTexture(n.TEXTURE_2D, e.texture.webGLTexture), n.viewport(0, 0, e.width, e.height), this.setUVs(0, 0, 0, 1, 1, 1, 1, 0), n.bindFramebuffer(n.FRAMEBUFFER, t.framebuffer.webGLFramebuffer), n.framebufferTexture2D(n.FRAMEBUFFER, n.COLOR_ATTACHMENT0, n.TEXTURE_2D, t.texture.webGLTexture, 0), n.clearColor(0, 0, 0, 0), n.clear(n.COLOR_BUFFER_BIT), n.bufferData(n.ARRAY_BUFFER, this.quadVertexData, n.STATIC_DRAW), n.drawArrays(n.TRIANGLES, 0, 6), n.bindFramebuffer(n.FRAMEBUFFER, null);
		},
		blendFrames: function(e, t, n, r, i) {
			this.manager.blendFrames(e, t, n, r, i);
		},
		blendFramesAdditive: function(e, t, n, r, i) {
			this.manager.blendFramesAdditive(e, t, n, r, i);
		},
		drawToGame: function(e) {
			this.currentShader = null, this.setShader(this.copyShader), this.bindAndDraw(e);
		},
		copyToGame: function(e) {
			this.currentShader = null, this.setShader(this.gameShader), this.bindAndDraw(e);
		},
		bindAndDraw: function(e) {
			var t = this.gl, n = this.renderer;
			this.set1i("uMainSampler", 0), this.customMainSampler ? this.setTexture2D(this.customMainSampler) : this.setTexture2D(e.texture);
			var r = this._tempMatrix1.loadIdentity(), i = this.targetBounds.x, a = this.targetBounds.y, o = i + e.width, s = a + e.height, c = r.getX(i, a), l = r.getX(i, s), u = r.getX(o, s), d = r.getX(o, a), f = r.getY(i, a), p = r.getY(i, s), m = r.getY(o, s), h = r.getY(o, a), g = 16777215;
			this.batchVert(c, f, 0, 0, 0, 0, g), this.batchVert(l, p, 0, 1, 0, 0, g), this.batchVert(u, m, 1, 1, 0, 0, g), this.batchVert(c, f, 0, 0, 0, 0, g), this.batchVert(u, m, 1, 1, 0, 0, g), this.batchVert(d, h, 1, 0, 0, 0, g), n.restoreFramebuffer(!1, !0), n.currentFramebuffer || t.viewport(0, 0, n.width, n.height), n.restoreStencilMask(), this.flush(), this.tempSprite = null;
		},
		onDraw: function(e) {
			this.drawToGame(e);
		},
		setUVs: function(e, t, n, r, i, a, o, s) {
			var c = this.quadVertexViewF32;
			c[2] = e, c[3] = t, c[9] = n, c[10] = r, c[16] = i, c[17] = a, c[23] = e, c[24] = t, c[30] = i, c[31] = a, c[37] = o, c[38] = s;
		},
		setTargetUVs: function(e, t) {
			var n = t.height / e.height;
			n = n > .5 ? .5 - (n - .5) : .5 + (.5 - n), this.setUVs(0, n, 0, 1 + n, 1, 1 + n, 1, n);
		},
		resetUVs: function() {
			this.setUVs(0, 0, 0, 1, 1, 1, 1, 0);
		},
		destroy: function() {
			return this.renderer.deleteBuffer(this.quadVertexBuffer), this.drawSpriteShader = null, this.copyShader = null, this.gameShader = null, this.colorMatrixShader = null, this.quadVertexData = null, this.quadVertexBuffer = null, this.quadVertexViewF32 = null, this.fsTarget = null, this.tempSprite = null, l.prototype.destroy.call(this), this;
		}
	});
})), zs = /* @__PURE__ */ e(((e, t) => {
	t.exports = "#define SHADER_NAME PHASER_ADD_BLEND_FS\nprecision mediump float;\nuniform sampler2D uMainSampler1;\nuniform sampler2D uMainSampler2;\nuniform float uStrength;\nvarying vec2 outTexCoord;\nvoid main ()\n{\n    vec4 frame1 = texture2D(uMainSampler1, outTexCoord);\n    vec4 frame2 = texture2D(uMainSampler2, outTexCoord);\n    gl_FragColor = frame1 + frame2 * uStrength;\n}";
})), Bs = /* @__PURE__ */ e(((e, t) => {
	t.exports = "#define SHADER_NAME PHASER_COPY_FS\nprecision mediump float;\nuniform sampler2D uMainSampler;\nuniform float uBrightness;\nvarying vec2 outTexCoord;\nvoid main ()\n{\n    gl_FragColor = texture2D(uMainSampler, outTexCoord) * uBrightness;\n}";
})), Vs = /* @__PURE__ */ e(((e, t) => {
	t.exports = "#define SHADER_NAME PHASER_LIGHT_FS\nprecision mediump float;\nstruct Light\n{\n    vec2 position;\n    vec3 color;\n    float intensity;\n    float radius;\n};\nconst int kMaxLights = %LIGHT_COUNT%;\nuniform vec4 uCamera; /* x, y, rotation, zoom */\nuniform vec2 uResolution;\nuniform sampler2D uMainSampler;\nuniform sampler2D uNormSampler;\nuniform vec3 uAmbientLightColor;\nuniform Light uLights[kMaxLights];\nuniform mat3 uInverseRotationMatrix;\nuniform int uLightCount;\nvarying vec2 outTexCoord;\nvarying float outTexId;\nvarying float outTintEffect;\nvarying vec4 outTint;\nvoid main ()\n{\n    vec3 finalColor = vec3(0.0, 0.0, 0.0);\n    vec4 texel = vec4(outTint.bgr * outTint.a, outTint.a);\n    vec4 texture = texture2D(uMainSampler, outTexCoord);\n    vec4 color = texture * texel;\n    if (outTintEffect == 1.0)\n    {\n        color.rgb = mix(texture.rgb, outTint.bgr * outTint.a, texture.a);\n    }\n    else if (outTintEffect == 2.0)\n    {\n        color = texel;\n    }\n    vec3 normalMap = texture2D(uNormSampler, outTexCoord).rgb;\n    vec3 normal = normalize(uInverseRotationMatrix * vec3(normalMap * 2.0 - 1.0));\n    vec2 res = vec2(min(uResolution.x, uResolution.y)) * uCamera.w;\n    for (int index = 0; index < kMaxLights; ++index)\n    {\n        if (index < uLightCount)\n        {\n            Light light = uLights[index];\n            vec3 lightDir = vec3((light.position.xy / res) - (gl_FragCoord.xy / res), 0.1);\n            vec3 lightNormal = normalize(lightDir);\n            float distToSurf = length(lightDir) * uCamera.w;\n            float diffuseFactor = max(dot(normal, lightNormal), 0.0);\n            float radius = (light.radius / res.x * uCamera.w) * uCamera.w;\n            float attenuation = clamp(1.0 - distToSurf * distToSurf / (radius * radius), 0.0, 1.0);\n            vec3 diffuse = light.color * diffuseFactor;\n            finalColor += (attenuation * diffuse) * light.intensity;\n        }\n    }\n    vec4 colorOutput = vec4(uAmbientLightColor + finalColor, 1.0);\n    gl_FragColor = color * vec4(colorOutput.rgb * colorOutput.a, colorOutput.a);\n}";
})), Hs = /* @__PURE__ */ e(((e, t) => {
	t.exports = "#define SHADER_NAME PHASER_LINEAR_BLEND_FS\nprecision mediump float;\nuniform sampler2D uMainSampler1;\nuniform sampler2D uMainSampler2;\nuniform float uStrength;\nvarying vec2 outTexCoord;\nvoid main ()\n{\n    vec4 frame1 = texture2D(uMainSampler1, outTexCoord);\n    vec4 frame2 = texture2D(uMainSampler2, outTexCoord);\n    gl_FragColor = mix(frame1, frame2 * uStrength, 0.5);\n}";
})), Us = /* @__PURE__ */ e(((e, t) => {
	t.exports = "#define SHADER_NAME PHASER_MESH_FS\nprecision mediump float;\nuniform vec3 uLightPosition;\nuniform vec3 uLightAmbient;\nuniform vec3 uLightDiffuse;\nuniform vec3 uLightSpecular;\nuniform vec3 uFogColor;\nuniform float uFogNear;\nuniform float uFogFar;\nuniform vec3 uMaterialAmbient;\nuniform vec3 uMaterialDiffuse;\nuniform vec3 uMaterialSpecular;\nuniform float uMaterialShine;\nuniform vec3 uCameraPosition;\nuniform sampler2D uTexture;\nvarying vec2 vTextureCoord;\nvarying vec3 vNormal;\nvarying vec3 vPosition;\nvoid main (void)\n{\n    vec4 color = texture2D(uTexture, vTextureCoord);\n    vec3 ambient = uLightAmbient * uMaterialAmbient;\n    vec3 norm = normalize(vNormal);\n    vec3 lightDir = normalize(uLightPosition - vPosition);\n    float diff = max(dot(norm, lightDir), 0.0);\n    vec3 diffuse = uLightDiffuse * (diff * uMaterialDiffuse);\n    vec3 viewDir = normalize(uCameraPosition - vPosition);\n    vec3 reflectDir = reflect(-lightDir, norm);\n    float spec = pow(max(dot(viewDir, reflectDir), 0.0), uMaterialShine);\n    vec3 specular = uLightSpecular * (spec * uMaterialSpecular);\n    vec3 result = (ambient + diffuse + specular) * color.rgb;\n    float depth = gl_FragCoord.z / gl_FragCoord.w;\n    float fogFactor = smoothstep(uFogNear, uFogFar, depth);\n    gl_FragColor.rgb = mix(result.rgb, uFogColor, fogFactor);\n    gl_FragColor.a = color.a;\n}";
})), Ws = /* @__PURE__ */ e(((e, t) => {
	t.exports = "#define SHADER_NAME PHASER_MESH_VS\nprecision mediump float;\nattribute vec3 aVertexPosition;\nattribute vec3 aVertexNormal;\nattribute vec2 aTextureCoord;\nuniform mat4 uViewProjectionMatrix;\nuniform mat4 uModelMatrix;\nuniform mat4 uNormalMatrix;\nvarying vec2 vTextureCoord;\nvarying vec3 vNormal;\nvarying vec3 vPosition;\nvoid main ()\n{\n    vTextureCoord = aTextureCoord;\n    vPosition = vec3(uModelMatrix * vec4(aVertexPosition, 1.0));\n    vNormal = vec3(uNormalMatrix * vec4(aVertexNormal, 1.0));\n    gl_Position = uViewProjectionMatrix * uModelMatrix * vec4(aVertexPosition, 1.0);\n}";
})), Gs = /* @__PURE__ */ e(((e, t) => {
	t.exports = "#define SHADER_NAME PHASER_MOBILE_FS\n#ifdef GL_FRAGMENT_PRECISION_HIGH\nprecision highp float;\n#else\nprecision mediump float;\n#endif\nuniform sampler2D uMainSampler;\nvarying vec2 outTexCoord;\nvarying float outTintEffect;\nvarying vec4 outTint;\nvoid main ()\n{\n    vec4 texel = vec4(outTint.bgr * outTint.a, outTint.a);\n    vec4 texture = texture2D(uMainSampler, outTexCoord);\n    vec4 color = texture * texel;\n    if (outTintEffect == 1.0)\n    {\n        color.rgb = mix(texture.rgb, outTint.bgr * outTint.a, texture.a);\n    }\n    else if (outTintEffect == 2.0)\n    {\n        color = texel;\n    }\n    gl_FragColor = color;\n}";
})), Ks = /* @__PURE__ */ e(((e, t) => {
	t.exports = "#define SHADER_NAME PHASER_MOBILE_VS\nprecision mediump float;\nuniform mat4 uProjectionMatrix;\nuniform vec2 uResolution;\nattribute vec2 inPosition;\nattribute vec2 inTexCoord;\nattribute float inTexId;\nattribute float inTintEffect;\nattribute vec4 inTint;\nvarying vec2 outTexCoord;\nvarying float outTintEffect;\nvarying vec4 outTint;\nvoid main ()\n{\n    gl_Position = uProjectionMatrix * vec4(inPosition, 1.0, 1.0);\n    outTexCoord = inTexCoord;\n    outTint = inTint;\n    outTintEffect = inTintEffect;\n}";
})), qs = /* @__PURE__ */ e(((e, t) => {
	t.exports = "#define SHADER_NAME PHASER_POINTLIGHT_FS\nprecision mediump float;\nuniform vec2 uResolution;\nuniform float uCameraZoom;\nvarying vec4 lightPosition;\nvarying vec4 lightColor;\nvarying float lightRadius;\nvarying float lightAttenuation;\nvoid main ()\n{\n    vec2 center = (lightPosition.xy + 1.0) * (uResolution.xy * 0.5);\n    float distToSurf = length(center - gl_FragCoord.xy);\n    float radius = 1.0 - distToSurf / (lightRadius * uCameraZoom);\n    float intensity = smoothstep(0.0, 1.0, radius * lightAttenuation);\n    vec4 color = vec4(intensity, intensity, intensity, 0.0) * lightColor;\n    gl_FragColor = vec4(color.rgb * lightColor.a, color.a);\n}";
})), Js = /* @__PURE__ */ e(((e, t) => {
	t.exports = "#define SHADER_NAME PHASER_POINTLIGHT_VS\nprecision mediump float;\nuniform mat4 uProjectionMatrix;\nattribute vec2 inPosition;\nattribute vec2 inLightPosition;\nattribute vec4 inLightColor;\nattribute float inLightRadius;\nattribute float inLightAttenuation;\nvarying vec4 lightPosition;\nvarying vec4 lightColor;\nvarying float lightRadius;\nvarying float lightAttenuation;\nvoid main ()\n{\n    lightColor = inLightColor;\n    lightRadius = inLightRadius;\n    lightAttenuation = inLightAttenuation;\n    lightPosition = uProjectionMatrix * vec4(inLightPosition, 1.0, 1.0);\n    gl_Position = uProjectionMatrix * vec4(inPosition, 1.0, 1.0);\n}";
})), Ys = /* @__PURE__ */ e(((e, t) => {
	t.exports = {
		AddBlendFrag: zs(),
		BitmapMaskFrag: zo(),
		BitmapMaskVert: Bo(),
		ColorMatrixFrag: js(),
		CopyFrag: Bs(),
		FXBarrelFrag: $o(),
		FXBloomFrag: rs(),
		FXBlurHighFrag: ss(),
		FXBlurLowFrag: as(),
		FXBlurMedFrag: os(),
		FXBokehFrag: ls(),
		FXCircleFrag: ds(),
		FXDisplacementFrag: ms(),
		FXGlowFrag: gs(),
		FXGradientFrag: vs(),
		FXPixelateFrag: bs(),
		FXShadowFrag: Ss(),
		FXShineFrag: ws(),
		FXVignetteFrag: Es(),
		FXWipeFrag: Os(),
		LightFrag: Vs(),
		LinearBlendFrag: Hs(),
		MeshFrag: Us(),
		MeshVert: Ws(),
		MobileFrag: Gs(),
		MobileVert: Ks(),
		MultiFrag: Ns(),
		MultiVert: Ps(),
		PointLightFrag: qs(),
		PointLightVert: Js(),
		PostFXFrag: es(),
		QuadVert: ts(),
		SingleFrag: Is(),
		SingleVert: Ls()
	};
})), Xs = /* @__PURE__ */ e(((e, t) => {
	var n = c(), r = As(), i = U(), a = V(), o = Rs(), s = Ys(), l = Z();
	t.exports = new n({
		Extends: o,
		initialize: function(e) {
			e.shaders = [
				l.setGlowQuality(s.FXGlowFrag, e.game),
				s.FXShadowFrag,
				s.FXPixelateFrag,
				s.FXVignetteFrag,
				s.FXShineFrag,
				s.FXBlurLowFrag,
				s.FXBlurMedFrag,
				s.FXBlurHighFrag,
				s.FXGradientFrag,
				s.FXBloomFrag,
				s.ColorMatrixFrag,
				s.FXCircleFrag,
				s.FXBarrelFrag,
				s.FXDisplacementFrag,
				s.FXWipeFrag,
				s.FXBokehFrag
			], o.call(this, e);
			var t = this.game;
			this.glow = new r.Glow(t), this.shadow = new r.Shadow(t), this.pixelate = new r.Pixelate(t), this.vignette = new r.Vignette(t), this.shine = new r.Shine(t), this.gradient = new r.Gradient(t), this.circle = new r.Circle(t), this.barrel = new r.Barrel(t), this.wipe = new r.Wipe(t), this.bokeh = new r.Bokeh(t);
			var n = [];
			n[i.GLOW] = this.onGlow, n[i.SHADOW] = this.onShadow, n[i.PIXELATE] = this.onPixelate, n[i.VIGNETTE] = this.onVignette, n[i.SHINE] = this.onShine, n[i.BLUR] = this.onBlur, n[i.GRADIENT] = this.onGradient, n[i.BLOOM] = this.onBloom, n[i.COLOR_MATRIX] = this.onColorMatrix, n[i.CIRCLE] = this.onCircle, n[i.BARREL] = this.onBarrel, n[i.DISPLACEMENT] = this.onDisplacement, n[i.WIPE] = this.onWipe, n[i.BOKEH] = this.onBokeh, this.fxHandlers = n, this.source, this.target, this.swap;
		},
		onDraw: function(e, t, n) {
			this.source = e, this.target = t, this.swap = n;
			var r = e.width, i = e.height, a = this.tempSprite, o = this.fxHandlers;
			if (a && a.preFX) for (var s = a.preFX.list, c = 0; c < s.length; c++) {
				var l = s[c];
				l.active && o[l.type].call(this, l, r, i);
			}
			this.drawToGame(this.source);
		},
		runDraw: function() {
			var e = this.source, t = this.target;
			this.copy(e, t), this.source = t, this.target = e;
		},
		onGlow: function(e, t, n) {
			var r = this.shaders[i.GLOW];
			this.setShader(r), this.glow.onPreRender(e, r, t, n), this.runDraw();
		},
		onShadow: function(e) {
			var t = this.shaders[i.SHADOW];
			this.setShader(t), this.shadow.onPreRender(e, t), this.runDraw();
		},
		onPixelate: function(e, t, n) {
			var r = this.shaders[i.PIXELATE];
			this.setShader(r), this.pixelate.onPreRender(e, r, t, n), this.runDraw();
		},
		onVignette: function(e) {
			var t = this.shaders[i.VIGNETTE];
			this.setShader(t), this.vignette.onPreRender(e, t), this.runDraw();
		},
		onShine: function(e, t, n) {
			var r = this.shaders[i.SHINE];
			this.setShader(r), this.shine.onPreRender(e, r, t, n), this.runDraw();
		},
		onBlur: function(e, t, n) {
			var r = a(e, "quality"), o = this.shaders[i.BLUR + r];
			this.setShader(o), this.set1i("uMainSampler", 0), this.set2f("resolution", t, n), this.set1f("strength", a(e, "strength")), this.set3fv("color", a(e, "glcolor"));
			for (var s = a(e, "x"), c = a(e, "y"), l = a(e, "steps"), u = 0; u < l; u++) this.set2f("offset", s, 0), this.runDraw(), this.set2f("offset", 0, c), this.runDraw();
		},
		onGradient: function(e) {
			var t = this.shaders[i.GRADIENT];
			this.setShader(t), this.gradient.onPreRender(e, t), this.runDraw();
		},
		onBloom: function(e, t, n) {
			var r = this.shaders[i.BLOOM];
			this.copySprite(this.source, this.swap), this.setShader(r), this.set1i("uMainSampler", 0), this.set1f("strength", a(e, "blurStrength")), this.set3fv("color", a(e, "glcolor"));
			for (var o = 2 / t * a(e, "offsetX"), s = 2 / n * a(e, "offsetY"), c = a(e, "steps"), l = 0; l < c; l++) this.set2f("offset", o, 0), this.runDraw(), this.set2f("offset", 0, s), this.runDraw();
			this.blendFrames(this.swap, this.source, this.target, a(e, "strength")), this.copySprite(this.target, this.source);
		},
		onColorMatrix: function(e) {
			this.setShader(this.colorMatrixShader), this.set1fv("uColorMatrix", e.getData()), this.set1f("uAlpha", e.alpha), this.runDraw();
		},
		onCircle: function(e, t, n) {
			var r = this.shaders[i.CIRCLE];
			this.setShader(r), this.circle.onPreRender(e, r, t, n), this.runDraw();
		},
		onBarrel: function(e) {
			var t = this.shaders[i.BARREL];
			this.setShader(t), this.barrel.onPreRender(e, t), this.runDraw();
		},
		onDisplacement: function(e) {
			this.setShader(this.shaders[i.DISPLACEMENT]), this.set1i("uDisplacementSampler", 1), this.set2f("amount", e.x, e.y), this.bindTexture(e.glTexture, 1), this.runDraw();
		},
		onWipe: function(e) {
			var t = this.shaders[i.WIPE];
			this.setShader(t), this.wipe.onPreRender(e, t), this.runDraw();
		},
		onBokeh: function(e, t, n) {
			var r = this.shaders[i.BOKEH];
			this.setShader(r), this.bokeh.onPreRender(e, r, t, n), this.runDraw();
		},
		destroy: function() {
			return this.glow.destroy(), this.shadow.destroy(), this.pixelate.destroy(), this.vignette.destroy(), this.shine.destroy(), this.gradient.destroy(), this.circle.destroy(), this.barrel.destroy(), this.wipe.destroy(), this.bokeh.destroy(), this.fxHandlers = null, this.source = null, this.target = null, this.swap = null, o.prototype.destroy.call(this), this;
		}
	});
})), Zs = /* @__PURE__ */ e(((e, t) => {
	var n = c(), r = V(), i = Vs(), a = Fs(), o = Wn(), s = K(), l = Zo();
	t.exports = new n({
		Extends: a,
		initialize: function(e) {
			e.fragShader = r(e, "fragShader", i).replace("%LIGHT_COUNT%", e.game.renderer.config.maxLights), a.call(this, e), this.inverseRotationMatrix = new Float32Array([
				1,
				0,
				0,
				0,
				1,
				0,
				0,
				0,
				1
			]), this.currentNormalMap, this.lightsActive = !0, this.tempVec2 = new s(), this._tempMatrix = new o(), this._tempMatrix2 = new o();
		},
		boot: function() {
			l.prototype.boot.call(this);
		},
		onRender: function(e, t) {
			var n = e.sys.lights;
			if (this.lightsActive = !1, n && n.active) {
				var r = n.getLights(t), i = r.length;
				this.lightsActive = !0;
				var a, o = this.renderer.height, s = t.matrix, c = this.tempVec2;
				for (this.set1i("uMainSampler", 0), this.set1i("uNormSampler", 1), this.set2f("uResolution", this.width / 2, this.height / 2), this.set4f("uCamera", t.x, t.y, t.rotation, t.zoom), this.set3f("uAmbientLightColor", n.ambientColor.r, n.ambientColor.g, n.ambientColor.b), this.set1i("uLightCount", i), a = 0; a < i; a++) {
					var l = r[a].light, u = l.color, d = "uLights[" + a + "].";
					s.transformPoint(l.x, l.y, c), this.set2f(d + "position", c.x - t.scrollX * l.scrollFactorX * t.zoom, o - (c.y - t.scrollY * l.scrollFactorY * t.zoom)), this.set3f(d + "color", u.r, u.g, u.b), this.set1f(d + "intensity", l.intensity), this.set1f(d + "radius", l.radius);
				}
				this.currentNormalMapRotation = null;
			}
		},
		setNormalMapRotation: function(e) {
			if (e !== this.currentNormalMapRotation || this.vertexCount === 0) {
				this.vertexCount > 0 && this.flush();
				var t = this.inverseRotationMatrix;
				if (e) {
					var n = -e, r = Math.cos(n), i = Math.sin(n);
					t[1] = i, t[3] = -i, t[0] = t[4] = r;
				} else t[0] = t[4] = 1, t[1] = t[3] = 0;
				this.setMatrix3fv("uInverseRotationMatrix", !1, t), this.currentNormalMapRotation = e;
			}
		},
		setTexture2D: function(e, t) {
			var n = this.renderer;
			e === void 0 && (e = n.whiteTexture);
			var r = this.getNormalMap(t);
			this.isNewNormalMap(e, r) && (this.flush(), this.createBatch(e), this.addTextureToBatch(r), this.currentNormalMap = r);
			var i = 0;
			return t && t.parentContainer ? i = t.getWorldTransformMatrix(this._tempMatrix, this._tempMatrix2).rotationNormalized : t && (i = t.rotation), this.currentBatch === null && (this.createBatch(e), this.addTextureToBatch(r)), this.setNormalMapRotation(i), 0;
		},
		setGameObject: function(e, t) {
			t === void 0 && (t = e.frame);
			var n = t.glTexture, r = this.getNormalMap(e);
			if (this.isNewNormalMap(n, r) && (this.flush(), this.createBatch(n), this.addTextureToBatch(r), this.currentNormalMap = r), e.parentContainer) {
				var i = e.getWorldTransformMatrix(this._tempMatrix, this._tempMatrix2);
				this.setNormalMapRotation(i.rotationNormalized);
			} else this.setNormalMapRotation(e.rotation);
			return this.currentBatch === null && (this.createBatch(n), this.addTextureToBatch(r)), 0;
		},
		isNewNormalMap: function(e, t) {
			return this.currentTexture !== e || this.currentNormalMap !== t;
		},
		getNormalMap: function(e) {
			var t;
			if (e) e.displayTexture ? t = e.displayTexture.dataSource[e.displayFrame.sourceIndex] : e.texture ? t = e.texture.dataSource[e.frame.sourceIndex] : e.tileset && (t = Array.isArray(e.tileset) ? e.tileset[0].image.dataSource[0] : e.tileset.image.dataSource[0]);
			else return this.renderer.normalTexture;
			return t ? t.glTexture : this.renderer.normalTexture;
		},
		batchSprite: function(e, t, n) {
			this.lightsActive && a.prototype.batchSprite.call(this, e, t, n);
		},
		batchTexture: function(e, t, n, r, i, o, s, c, l, u, d, f, p, m, h, g, _, v, y, b, x, S, C, w, T, E, D, O, k, A, j, M) {
			this.lightsActive && a.prototype.batchTexture.call(this, e, t, n, r, i, o, s, c, l, u, d, f, p, m, h, g, _, v, y, b, x, S, C, w, T, E, D, O, k, A, j, M);
		},
		batchTextureFrame: function(e, t, n, r, i, o, s) {
			this.lightsActive && a.prototype.batchTextureFrame.call(this, e, t, n, r, i, o, s);
		}
	});
})), Qs = /* @__PURE__ */ e(((e, t) => {
	var n = c(), r = V(), i = Fs(), a = Is(), o = Ls(), s = Vo(), l = Zo();
	t.exports = new n({
		Extends: i,
		initialize: function(e) {
			e.fragShader = r(e, "fragShader", a), e.vertShader = r(e, "vertShader", o), e.attributes = r(e, "attributes", [
				{
					name: "inPosition",
					size: 2
				},
				{
					name: "inTexCoord",
					size: 2
				},
				{ name: "inTexId" },
				{ name: "inTintEffect" },
				{
					name: "inTint",
					size: 4,
					type: s.UNSIGNED_BYTE,
					normalized: !0
				}
			]), e.forceZero = !0, e.resizeUniform = "uResolution", i.call(this, e);
		},
		boot: function() {
			l.prototype.boot.call(this);
			var e = this.renderer;
			this.set1i("uMainSampler", 0), this.set2f("uResolution", e.width, e.height);
		}
	});
})), $s = /* @__PURE__ */ e(((e, t) => {
	var n = c(), r = V(), i = qs(), a = Js(), o = Zo();
	t.exports = new n({
		Extends: o,
		initialize: function(e) {
			e.vertShader = r(e, "vertShader", a), e.fragShader = r(e, "fragShader", i), e.attributes = r(e, "attributes", [
				{
					name: "inPosition",
					size: 2
				},
				{
					name: "inLightPosition",
					size: 2
				},
				{ name: "inLightRadius" },
				{ name: "inLightAttenuation" },
				{
					name: "inLightColor",
					size: 4
				}
			]), o.call(this, e);
		},
		onRender: function(e, t) {
			this.set2f("uResolution", this.width, this.height), this.set1f("uCameraZoom", t.zoom);
		},
		batchPointLight: function(e, t, n, r, i, a, o, s, c, l, u, d) {
			var f = e.color, p = e.intensity, m = e.radius, h = e.attenuation, g = f.r * p, _ = f.g * p, v = f.b * p, y = t.alpha * e.alpha;
			this.shouldFlush(6) && this.flush(), this.currentBatch || this.setTexture2D(), this.batchLightVert(n, r, u, d, m, h, g, _, v, y), this.batchLightVert(i, a, u, d, m, h, g, _, v, y), this.batchLightVert(o, s, u, d, m, h, g, _, v, y), this.batchLightVert(n, r, u, d, m, h, g, _, v, y), this.batchLightVert(o, s, u, d, m, h, g, _, v, y), this.batchLightVert(c, l, u, d, m, h, g, _, v, y), this.currentBatch.count = this.vertexCount - this.currentBatch.start;
		},
		batchLightVert: function(e, t, n, r, i, a, o, s, c, l) {
			var u = this.vertexViewF32, d = this.vertexCount * this.currentShader.vertexComponentCount - 1;
			u[++d] = e, u[++d] = t, u[++d] = n, u[++d] = r, u[++d] = i, u[++d] = a, u[++d] = o, u[++d] = s, u[++d] = c, u[++d] = l, this.vertexCount++;
		}
	});
})), ec = /* @__PURE__ */ e(((e, t) => {
	var n = c(), r = V(), i = Fs();
	t.exports = new n({
		Extends: i,
		initialize: function(e) {
			e.topology = 5, e.batchSize = r(e, "batchSize", 256), i.call(this, e);
		}
	});
})), tc = /* @__PURE__ */ e(((e, t) => {
	var n = c(), r = V(), i = Fs(), a = Is(), o = Ls(), s = Zo();
	t.exports = new n({
		Extends: i,
		initialize: function(e) {
			e.fragShader = r(e, "fragShader", a), e.vertShader = r(e, "vertShader", o), e.forceZero = !0, i.call(this, e);
		},
		boot: function() {
			s.prototype.boot.call(this);
			var e = this.renderer;
			this.set1i("uMainSampler", 0), this.set2f("uResolution", e.width, e.height);
		}
	});
})), nc = /* @__PURE__ */ e(((e, t) => {
	var r = zs(), i = n(), a = c(), o = At(), s = js(), l = Bs(), u = V(), d = Hs(), f = ts(), p = Zo();
	t.exports = new a({
		Extends: p,
		initialize: function(e) {
			e.renderTarget = u(e, "renderTarget", [
				{
					scale: 1,
					autoResize: !0
				},
				{
					scale: 1,
					autoResize: !0
				},
				{
					scale: .5,
					autoResize: !0
				},
				{
					scale: .5,
					autoResize: !0
				}
			]), e.vertShader = u(e, "vertShader", f), e.shaders = u(e, "shaders", [
				{
					name: "Copy",
					fragShader: l
				},
				{
					name: "AddBlend",
					fragShader: r
				},
				{
					name: "LinearBlend",
					fragShader: d
				},
				{
					name: "ColorMatrix",
					fragShader: s
				}
			]), e.attributes = u(e, "attributes", [{
				name: "inPosition",
				size: 2
			}, {
				name: "inTexCoord",
				size: 2
			}]), e.vertices = [
				-1,
				-1,
				0,
				0,
				-1,
				1,
				0,
				1,
				1,
				1,
				1,
				1,
				-1,
				-1,
				0,
				0,
				1,
				1,
				1,
				1,
				1,
				-1,
				1,
				0
			], e.batchSize = 1, p.call(this, e), this.colorMatrix = new o(), this.copyShader, this.addShader, this.linearShader, this.colorMatrixShader, this.fullFrame1, this.fullFrame2, this.halfFrame1, this.halfFrame2;
		},
		boot: function() {
			p.prototype.boot.call(this);
			var e = this.shaders, t = this.renderTargets;
			this.copyShader = e[0], this.addShader = e[1], this.linearShader = e[2], this.colorMatrixShader = e[3], this.fullFrame1 = t[0], this.fullFrame2 = t[1], this.halfFrame1 = t[2], this.halfFrame2 = t[3];
		},
		copyFrame: function(e, t, n, r, i) {
			n === void 0 && (n = 1), r === void 0 && (r = !0), i === void 0 && (i = !0);
			var a = this.gl;
			this.setShader(this.copyShader), this.set1i("uMainSampler", 0), this.set1f("uBrightness", n), a.activeTexture(a.TEXTURE0), a.bindTexture(a.TEXTURE_2D, e.texture.webGLTexture), t ? (a.viewport(0, 0, t.width, t.height), a.bindFramebuffer(a.FRAMEBUFFER, t.framebuffer.webGLFramebuffer), a.framebufferTexture2D(a.FRAMEBUFFER, a.COLOR_ATTACHMENT0, a.TEXTURE_2D, t.texture.webGLTexture, 0)) : a.viewport(0, 0, e.width, e.height), r && (i ? a.clearColor(0, 0, 0, 0) : a.clearColor(0, 0, 0, 1), a.clear(a.COLOR_BUFFER_BIT)), a.bufferData(a.ARRAY_BUFFER, this.vertexData, a.STATIC_DRAW), a.drawArrays(a.TRIANGLES, 0, 6), a.bindFramebuffer(a.FRAMEBUFFER, null), a.bindTexture(a.TEXTURE_2D, null);
		},
		blitFrame: function(e, t, n, r, a, o, s) {
			n === void 0 && (n = 1), r === void 0 && (r = !0), a === void 0 && (a = !0), o === void 0 && (o = !1), s === void 0 && (s = !1);
			var c = this.gl;
			if (this.setShader(this.copyShader), this.set1i("uMainSampler", 0), this.set1f("uBrightness", n), c.activeTexture(c.TEXTURE0), c.bindTexture(c.TEXTURE_2D, e.texture.webGLTexture), e.height > t.height) c.viewport(0, 0, e.width, e.height), this.setTargetUVs(e, t);
			else {
				var l = t.height - e.height;
				c.viewport(0, l, e.width, e.height);
			}
			if (c.bindFramebuffer(c.FRAMEBUFFER, t.framebuffer.webGLFramebuffer), c.framebufferTexture2D(c.FRAMEBUFFER, c.COLOR_ATTACHMENT0, c.TEXTURE_2D, t.texture.webGLTexture, 0), r && (a ? c.clearColor(0, 0, 0, 0) : c.clearColor(0, 0, 0, 1), c.clear(c.COLOR_BUFFER_BIT)), o) {
				var u = this.renderer.currentBlendMode;
				this.renderer.setBlendMode(i.ERASE);
			}
			s && this.flipY(), c.bufferData(c.ARRAY_BUFFER, this.vertexData, c.STATIC_DRAW), c.drawArrays(c.TRIANGLES, 0, 6), o && this.renderer.setBlendMode(u), c.bindFramebuffer(c.FRAMEBUFFER, null), c.bindTexture(c.TEXTURE_2D, null), this.resetUVs();
		},
		copyFrameRect: function(e, t, n, r, i, a, o, s) {
			o === void 0 && (o = !0), s === void 0 && (s = !0);
			var c = this.gl;
			c.bindFramebuffer(c.FRAMEBUFFER, e.framebuffer.webGLFramebuffer), c.framebufferTexture2D(c.FRAMEBUFFER, c.COLOR_ATTACHMENT0, c.TEXTURE_2D, e.texture.webGLTexture, 0), o && (s ? c.clearColor(0, 0, 0, 0) : c.clearColor(0, 0, 0, 1), c.clear(c.COLOR_BUFFER_BIT)), c.activeTexture(c.TEXTURE0), c.bindTexture(c.TEXTURE_2D, t.texture.webGLTexture), c.copyTexSubImage2D(c.TEXTURE_2D, 0, 0, 0, n, r, i, a), c.bindFramebuffer(c.FRAMEBUFFER, null), c.bindTexture(c.TEXTURE_2D, null);
		},
		copyToGame: function(e) {
			var t = this.gl;
			this.setShader(this.copyShader), this.set1i("uMainSampler", 0), this.set1f("uBrightness", 1), this.renderer.popFramebuffer(), t.activeTexture(t.TEXTURE0), t.bindTexture(t.TEXTURE_2D, e.texture.webGLTexture), t.bufferData(t.ARRAY_BUFFER, this.vertexData, t.STATIC_DRAW), t.drawArrays(t.TRIANGLES, 0, 6);
		},
		drawFrame: function(e, t, n, r) {
			n === void 0 && (n = !0), r === void 0 && (r = this.colorMatrix);
			var i = this.gl;
			this.setShader(this.colorMatrixShader), this.set1i("uMainSampler", 0), this.set1fv("uColorMatrix", r.getData()), this.set1f("uAlpha", r.alpha), i.activeTexture(i.TEXTURE0), i.bindTexture(i.TEXTURE_2D, e.texture.webGLTexture), t ? (i.viewport(0, 0, t.width, t.height), i.bindFramebuffer(i.FRAMEBUFFER, t.framebuffer.webGLFramebuffer), i.framebufferTexture2D(i.FRAMEBUFFER, i.COLOR_ATTACHMENT0, i.TEXTURE_2D, t.texture.webGLTexture, 0)) : i.viewport(0, 0, e.width, e.height), n ? i.clearColor(0, 0, 0, 0) : i.clearColor(0, 0, 0, 1), i.clear(i.COLOR_BUFFER_BIT), i.bufferData(i.ARRAY_BUFFER, this.vertexData, i.STATIC_DRAW), i.drawArrays(i.TRIANGLES, 0, 6), i.bindFramebuffer(i.FRAMEBUFFER, null), i.bindTexture(i.TEXTURE_2D, null);
		},
		blendFrames: function(e, t, n, r, i, a) {
			r === void 0 && (r = 1), i === void 0 && (i = !0), a === void 0 && (a = this.linearShader);
			var o = this.gl;
			this.setShader(a), this.set1i("uMainSampler1", 0), this.set1i("uMainSampler2", 1), this.set1f("uStrength", r), o.activeTexture(o.TEXTURE0), o.bindTexture(o.TEXTURE_2D, e.texture.webGLTexture), o.activeTexture(o.TEXTURE1), o.bindTexture(o.TEXTURE_2D, t.texture.webGLTexture), n ? (o.bindFramebuffer(o.FRAMEBUFFER, n.framebuffer.webGLFramebuffer), o.framebufferTexture2D(o.FRAMEBUFFER, o.COLOR_ATTACHMENT0, o.TEXTURE_2D, n.texture.webGLTexture, 0), o.viewport(0, 0, n.width, n.height)) : o.viewport(0, 0, e.width, e.height), i ? o.clearColor(0, 0, 0, 0) : o.clearColor(0, 0, 0, 1), o.clear(o.COLOR_BUFFER_BIT), o.bufferData(o.ARRAY_BUFFER, this.vertexData, o.STATIC_DRAW), o.drawArrays(o.TRIANGLES, 0, 6), o.bindFramebuffer(o.FRAMEBUFFER, null), o.bindTexture(o.TEXTURE_2D, null);
		},
		blendFramesAdditive: function(e, t, n, r, i) {
			this.blendFrames(e, t, n, r, i, this.addShader);
		},
		clearFrame: function(e, t) {
			t === void 0 && (t = !0);
			var n = this.gl;
			n.viewport(0, 0, e.width, e.height), n.bindFramebuffer(n.FRAMEBUFFER, e.framebuffer.webGLFramebuffer), t ? n.clearColor(0, 0, 0, 0) : n.clearColor(0, 0, 0, 1), n.clear(n.COLOR_BUFFER_BIT);
			var r = this.renderer.currentFramebuffer;
			n.bindFramebuffer(n.FRAMEBUFFER, r.webGLFramebuffer);
		},
		setUVs: function(e, t, n, r, i, a, o, s) {
			var c = this.vertexViewF32;
			c[2] = e, c[3] = t, c[6] = n, c[7] = r, c[10] = i, c[11] = a, c[14] = e, c[15] = t, c[18] = i, c[19] = a, c[22] = o, c[23] = s;
		},
		setTargetUVs: function(e, t) {
			var n = t.height / e.height;
			n = n > .5 ? .5 - (n - .5) : .5 + (.5 - n), this.setUVs(0, n, 0, 1 + n, 1, 1 + n, 1, n);
		},
		flipX: function() {
			this.setUVs(1, 0, 1, 1, 0, 1, 0, 0);
		},
		flipY: function() {
			this.setUVs(0, 1, 0, 0, 1, 0, 1, 1);
		},
		resetUVs: function() {
			this.setUVs(0, 0, 0, 1, 1, 1, 1, 0);
		}
	});
})), rc = /* @__PURE__ */ e(((e, t) => {
	var n = c(), r = _o(), i = E(), a = yt(), o = V(), s = Ro(), l = Na(), u = Qo(), d = As(), f = U(), p = Xs(), m = Zs(), h = Qs(), g = Fs(), _ = $s(), v = ec(), y = tc(), b = nc(), x = ze(), S = nt();
	t.exports = new n({
		initialize: function(e) {
			this.game = e.game, this.renderer = e, this.classes = new i([
				[r.UTILITY_PIPELINE, b],
				[r.MULTI_PIPELINE, g],
				[r.BITMAPMASK_PIPELINE, u],
				[r.SINGLE_PIPELINE, y],
				[r.ROPE_PIPELINE, v],
				[r.LIGHT_PIPELINE, m],
				[r.POINTLIGHT_PIPELINE, _],
				[r.MOBILE_PIPELINE, h]
			]), this.postPipelineClasses = new i(), this.pipelines = new i(), this.postPipelineInstances = [], this.default = null, this.current = null, this.previous = null, this.MULTI_PIPELINE = null, this.BITMAPMASK_PIPELINE = null, this.UTILITY_PIPELINE = null, this.MOBILE_PIPELINE = null, this.FX_PIPELINE = null, this.fullFrame1, this.fullFrame2, this.halfFrame1, this.halfFrame2, this.renderTargets = [], this.maxDimension = 0, this.frameInc = 32, this.targetIndex = 0;
		},
		boot: function(e, t, n) {
			var i = this.renderer, c = this.renderTargets;
			this.frameInc = Math.floor(o(e, "frameInc", 32));
			var l = i.width, u = i.height, m = this.game.config.disablePreFX;
			if (this.game.config.disablePostFX || this.postPipelineClasses.setAll([
				[String(f.BARREL), d.Barrel],
				[String(f.BLOOM), d.Bloom],
				[String(f.BLUR), d.Blur],
				[String(f.BOKEH), d.Bokeh],
				[String(f.CIRCLE), d.Circle],
				[String(f.COLOR_MATRIX), d.ColorMatrix],
				[String(f.DISPLACEMENT), d.Displacement],
				[String(f.GLOW), d.Glow],
				[String(f.GRADIENT), d.Gradient],
				[String(f.PIXELATE), d.Pixelate],
				[String(f.SHADOW), d.Shadow],
				[String(f.SHINE), d.Shine],
				[String(f.VIGNETTE), d.Vignette],
				[String(f.WIPE), d.Wipe]
			]), !m) {
				this.classes.set(r.FX_PIPELINE, p);
				for (var h = Math.ceil(Math.min(l, u) / this.frameInc), g = 1; g < h; g++) {
					var _ = g * this.frameInc;
					c.push(new s(i, _, _)), c.push(new s(i, _, _)), c.push(new s(i, _, _)), this.maxDimension = _;
				}
				c.push(new s(i, l, u, 1, 0, !0, !0)), c.push(new s(i, l, u, 1, 0, !0, !0)), c.push(new s(i, l, u, 1, 0, !0, !0));
			}
			var v, y, b = this, x = this.game;
			if (this.classes.each(function(e, t) {
				v = b.add(e, new t({ game: x })), e === r.UTILITY_PIPELINE && (b.UTILITY_PIPELINE = v, b.fullFrame1 = v.fullFrame1, b.fullFrame2 = v.fullFrame2, b.halfFrame1 = v.halfFrame1, b.halfFrame2 = v.halfFrame2);
			}), this.MULTI_PIPELINE = this.get(r.MULTI_PIPELINE), this.BITMAPMASK_PIPELINE = this.get(r.BITMAPMASK_PIPELINE), this.MOBILE_PIPELINE = this.get(r.MOBILE_PIPELINE), m || (this.FX_PIPELINE = this.get(r.FX_PIPELINE)), e) for (y in e) {
				var S = e[y];
				v = new S(x), v.name = y, v.isPostFX ? this.postPipelineClasses.set(y, S) : this.has(y) || (this.classes.set(y, S), this.add(y, v));
			}
			this.default = this.get(t), n && !a.os.desktop && (this.default = this.MOBILE_PIPELINE);
		},
		setDefaultPipeline: function(e) {
			var t = this.get(e);
			return t && (this.default = t), t;
		},
		add: function(e, t) {
			if (t.isPostFX) console.warn(e + " is a Post Pipeline. Use `addPostPipeline` instead");
			else {
				var n = this.pipelines, r = this.renderer;
				return n.has(e) ? console.warn("Pipeline exists: " + e) : (t.name = e, t.manager = this, n.set(e, t)), t.hasBooted || t.boot(), r.width !== 0 && r.height !== 0 && !t.isPreFX && t.resize(r.width, r.height), t;
			}
		},
		addPostPipeline: function(e, t) {
			this.postPipelineClasses.has(e) || this.postPipelineClasses.set(e, t);
		},
		flush: function() {
			this.current && this.current.flush();
		},
		has: function(e) {
			var t = this.pipelines;
			return typeof e == "string" ? t.has(e) : !!t.contains(e);
		},
		get: function(e) {
			var t = this.pipelines;
			if (typeof e == "string") return t.get(e);
			if (t.contains(e)) return e;
		},
		getPostPipeline: function(e, t, n) {
			var r = this.postPipelineClasses, i, a = "", o = typeof e;
			if (o === "string" || o === "number" ? (i = r.get(e), a = e) : o === "function" ? (r.contains(e) && (i = e), a = e.name) : o === "object" && (i = r.get(e.name), a = e.name), i) {
				var s = new i(this.game, n);
				return s.name = a, t && (s.gameObject = t), this.postPipelineInstances.push(s), s;
			}
		},
		removePostPipeline: function(e) {
			S(this.postPipelineInstances, e);
		},
		remove: function(e, t, n) {
			t === void 0 && (t = !0), n === void 0 && (n = !0), this.pipelines.delete(e), t && this.classes.delete(e), n && this.postPipelineClasses.delete(e);
		},
		set: function(e, t, n) {
			if (!e.isPostFX) return this.isCurrent(e, n) || (this.flush(), this.current && this.current.unbind(), this.current = e, e.bind(n)), e.updateProjectionMatrix(), e.onBind(t), e;
		},
		preBatch: function(e) {
			if (e.hasPostPipeline) {
				this.flush();
				for (var t = e.postPipelines, n = t.length - 1; n >= 0; n--) {
					var r = t[n];
					r.active && r.preBatch(e);
				}
			}
		},
		postBatch: function(e) {
			if (e.hasPostPipeline) {
				this.flush();
				for (var t = e.postPipelines, n = 0; n < t.length; n++) {
					var r = t[n];
					r.active && r.postBatch(e);
				}
			}
		},
		preBatchCamera: function(e) {
			if (e.hasPostPipeline) {
				this.flush();
				for (var t = e.postPipelines, n = t.length - 1; n >= 0; n--) {
					var r = t[n];
					r.active && r.preBatch(e);
				}
			}
		},
		postBatchCamera: function(e) {
			if (e.hasPostPipeline) {
				this.flush();
				for (var t = e.postPipelines, n = 0; n < t.length; n++) {
					var r = t[n];
					r.active && r.postBatch(e);
				}
			}
		},
		isCurrent: function(e, t) {
			var n = this.renderer, r = this.current;
			return r && !t && (t = r.currentShader), r === e && t.program === n.currentProgram;
		},
		copyFrame: function(e, t, n, r, i) {
			return this.setUtility(this.UTILITY_PIPELINE.copyShader).copyFrame(e, t, n, r, i), this;
		},
		copyToGame: function(e) {
			return this.setUtility(this.UTILITY_PIPELINE.copyShader).copyToGame(e), this;
		},
		drawFrame: function(e, t, n, r) {
			return this.setUtility(this.UTILITY_PIPELINE.colorMatrixShader).drawFrame(e, t, n, r), this;
		},
		blendFrames: function(e, t, n, r, i) {
			return this.setUtility(this.UTILITY_PIPELINE.linearShader).blendFrames(e, t, n, r, i), this;
		},
		blendFramesAdditive: function(e, t, n, r, i) {
			return this.setUtility(this.UTILITY_PIPELINE.addShader).blendFramesAdditive(e, t, n, r, i), this;
		},
		clearFrame: function(e, t) {
			return this.UTILITY_PIPELINE.clearFrame(e, t), this;
		},
		blitFrame: function(e, t, n, r, i, a) {
			return this.setUtility(this.UTILITY_PIPELINE.copyShader).blitFrame(e, t, n, r, i, a), this;
		},
		copyFrameRect: function(e, t, n, r, i, a, o, s) {
			return this.UTILITY_PIPELINE.copyFrameRect(e, t, n, r, i, a, o, s), this;
		},
		forceZero: function() {
			return this.current && this.current.forceZero;
		},
		setMulti: function() {
			return this.set(this.MULTI_PIPELINE);
		},
		setUtility: function(e) {
			return this.UTILITY_PIPELINE.bind(e);
		},
		setFX: function() {
			return this.set(this.FX_PIPELINE);
		},
		restoreContext: function() {
			this.rebind(), this.pipelines.each(function(e, t) {
				t.restoreContext();
			}), x(this.postPipelineInstances, function(e) {
				e.restoreContext();
			});
		},
		rebind: function(e) {
			e === void 0 && this.previous && (e = this.previous);
			var t = this.renderer, n = t.gl;
			n.disable(n.DEPTH_TEST), n.disable(n.CULL_FACE), t.hasActiveStencilMask() ? n.clear(n.DEPTH_BUFFER_BIT) : (n.disable(n.STENCIL_TEST), n.clear(n.DEPTH_BUFFER_BIT | n.STENCIL_BUFFER_BIT)), n.viewport(0, 0, t.width, t.height), t.currentProgram = null, t.setBlendMode(0, !0);
			var r = t.vaoExtension;
			r && r.bindVertexArrayOES(null);
			var i = this.pipelines.entries;
			for (var a in i) i[a].glReset = !0;
			e && (this.current = e, e.rebind());
		},
		clear: function() {
			var e = this.renderer;
			this.flush(), this.current ? (this.current.unbind(), this.previous = this.current, this.current = null) : this.previous = null, e.currentProgram = null, e.setBlendMode(0, !0);
			var t = e.vaoExtension;
			t && t.bindVertexArrayOES(null);
		},
		getRenderTarget: function(e) {
			var t = this.renderTargets, n = 3;
			if (e > this.maxDimension) return this.targetIndex = t.length - n, t[this.targetIndex];
			var r = (l(e, this.frameInc, 0, !0) - 1) * n;
			return this.targetIndex = r, t[r];
		},
		getSwapRenderTarget: function() {
			return this.renderTargets[this.targetIndex + 1];
		},
		getAltSwapRenderTarget: function() {
			return this.renderTargets[this.targetIndex + 2];
		},
		destroy: function() {
			this.flush(), this.classes.clear(), this.postPipelineClasses.clear(), this.pipelines.clear(), this.renderer = null, this.game = null, this.classes = null, this.postPipelineClasses = null, this.pipelines = null, this.default = null, this.current = null, this.previous = null;
		}
	});
})), ic = /* @__PURE__ */ e(((e, t) => {
	var n = ft(), r = xr(), i = V();
	t.exports = function(e, t) {
		var a = e, o = i(t, "callback"), s = i(t, "type", "image/png"), c = i(t, "encoder", .92), l = Math.abs(Math.round(i(t, "x", 0))), u = Math.abs(Math.round(i(t, "y", 0))), d = i(t, "getPixel", !1), f = i(t, "isFramebuffer", !1), p = f ? i(t, "bufferWidth", 1) : a.drawingBufferWidth, m = f ? i(t, "bufferHeight", 1) : a.drawingBufferHeight;
		if (d) {
			var h = /* @__PURE__ */ new Uint8Array(4), g = f ? u : m - u;
			a.readPixels(l, g, 1, 1, a.RGBA, a.UNSIGNED_BYTE, h), o.call(null, new r(h[0], h[1], h[2], h[3]));
		} else {
			var _ = Math.floor(i(t, "width", p)), v = Math.floor(i(t, "height", m)), y = _ * v * 4, b = new Uint8Array(y);
			a.readPixels(l, m - u - v, _, v, a.RGBA, a.UNSIGNED_BYTE, b);
			for (var x = n.createWebGL(this, _, v), S = x.getContext("2d", { willReadFrequently: !0 }), C = S.getImageData(0, 0, _, v), w = C.data, T = 0; T < v; T++) for (var E = 0; E < _; E++) {
				var D = ((v - T - 1) * _ + E) * 4, O = f ? y - (T * _ + (_ - E)) * 4 : (T * _ + E) * 4;
				w[O + 0] = b[D + 0], w[O + 1] = b[D + 1], w[O + 2] = b[D + 2], w[O + 3] = b[D + 3];
			}
			S.putImageData(C, 0, 0);
			var k = new Image();
			k.onerror = function() {
				o.call(null), n.remove(x);
			}, k.onload = function() {
				o.call(null, k), n.remove(x);
			}, k.src = x.toDataURL(s, c);
		}
	};
})), ac = /* @__PURE__ */ e(((e, t) => {
	t.exports = new (c())({
		initialize: function(e, t, n, r) {
			this.webGLBuffer = null, this.gl = e, this.initialDataOrSize = t, this.bufferType = n, this.bufferUsage = r, this.createResource();
		},
		createResource: function() {
			if (this.initialDataOrSize !== null) {
				var e = this.gl;
				if (!e.isContextLost()) {
					var t = this.bufferType, n = e.createBuffer();
					this.webGLBuffer = n, e.bindBuffer(t, this.webGLBuffer), e.bufferData(t, this.initialDataOrSize, this.bufferUsage), e.bindBuffer(t, null);
				}
			}
		},
		destroy: function() {
			var e = this.gl;
			e.isContextLost() || e.deleteBuffer(this.webGLBuffer), this.webGLBuffer = null, this.initialDataOrSize = null, this.gl = null;
		}
	});
})), oc = /* @__PURE__ */ e(((e, t) => {
	t.exports = new (c())({
		initialize: function(e, t, n) {
			this.webGLProgram = null, this.gl = e, this.vertexSource = t, this.fragmentSource = n, this.createResource();
		},
		createResource: function() {
			var e = this.gl;
			if (!e.isContextLost()) {
				var t = e.createProgram(), n = e.createShader(e.VERTEX_SHADER), r = e.createShader(e.FRAGMENT_SHADER);
				e.shaderSource(n, this.vertexSource), e.shaderSource(r, this.fragmentSource), e.compileShader(n), e.compileShader(r);
				var i = "Shader failed:\n";
				if (!e.getShaderParameter(n, e.COMPILE_STATUS)) throw Error("Vertex " + i + e.getShaderInfoLog(n));
				if (!e.getShaderParameter(r, e.COMPILE_STATUS)) throw Error("Fragment " + i + e.getShaderInfoLog(r));
				if (e.attachShader(t, n), e.attachShader(t, r), e.linkProgram(t), !e.getProgramParameter(t, e.LINK_STATUS)) throw Error("Link " + i + e.getProgramInfoLog(t));
				e.useProgram(t), this.webGLProgram = t;
			}
		},
		destroy: function() {
			this.webGLProgram && (this.gl.isContextLost() || this.gl.deleteProgram(this.webGLProgram), this.webGLProgram = null, this.gl = null);
		}
	});
})), sc = /* @__PURE__ */ e(((e, t) => {
	var n = c(), r = Aa(), i = new n({
		initialize: function(e, t, n, r, i, a, o, s, c, l, u, d, f) {
			this.webGLTexture = null, this.isRenderTexture = !1, this.gl = e, this.mipLevel = t, this.minFilter = n, this.magFilter = r, this.wrapT = i, this.wrapS = a, this.format = o, this.pixels = s, this.width = c, this.height = l, this.pma = u ?? !0, this.forceSize = !!d, this.flipY = !!f, this.__SPECTOR_Metadata = {}, this.createResource();
		},
		createResource: function() {
			var e = this.gl;
			if (!e.isContextLost()) {
				if (this.pixels instanceof i) this.webGLTexture = this.pixels.webGLTexture;
				else {
					var t = e.createTexture();
					t.__SPECTOR_Metadata = this.__SPECTOR_Metadata, this.webGLTexture = t, this._processTexture();
				}
			}
		},
		update: function(e, t, n, r, i, a, o, s, c) {
			t !== 0 && n !== 0 && (this.pixels = e, this.width = t, this.height = n, this.flipY = r, this.wrapS = i, this.wrapT = a, this.minFilter = o, this.magFilter = s, this.format = c, this.gl.isContextLost() || this._processTexture());
		},
		_processTexture: function() {
			var e = this.gl;
			e.activeTexture(e.TEXTURE0);
			var t = e.getParameter(e.TEXTURE_BINDING_2D);
			e.bindTexture(e.TEXTURE_2D, this.webGLTexture), e.texParameteri(e.TEXTURE_2D, e.TEXTURE_MIN_FILTER, this.minFilter), e.texParameteri(e.TEXTURE_2D, e.TEXTURE_MAG_FILTER, this.magFilter), e.texParameteri(e.TEXTURE_2D, e.TEXTURE_WRAP_S, this.wrapS), e.texParameteri(e.TEXTURE_2D, e.TEXTURE_WRAP_T, this.wrapT), e.pixelStorei(e.UNPACK_PREMULTIPLY_ALPHA_WEBGL, this.pma), e.pixelStorei(e.UNPACK_FLIP_Y_WEBGL, this.flipY);
			var n = this.pixels, i = this.mipLevel, a = this.width, o = this.height, s = this.format, c = !1;
			if (n == null) e.texImage2D(e.TEXTURE_2D, i, s, a, o, 0, s, e.UNSIGNED_BYTE, null), c = r(a, o);
			else if (n.compressed) {
				a = n.width, o = n.height, c = n.generateMipmap;
				for (var l = 0; l < n.mipmaps.length; l++) e.compressedTexImage2D(e.TEXTURE_2D, l, n.internalFormat, n.mipmaps[l].width, n.mipmaps[l].height, 0, n.mipmaps[l].data);
			} else n instanceof Uint8Array ? (e.texImage2D(e.TEXTURE_2D, i, s, a, o, 0, s, e.UNSIGNED_BYTE, n), c = r(a, o)) : (this.forceSize || (a = n.width, o = n.height), e.texImage2D(e.TEXTURE_2D, i, s, s, e.UNSIGNED_BYTE, n), c = r(a, o));
			c && e.generateMipmap(e.TEXTURE_2D), t ? e.bindTexture(e.TEXTURE_2D, t) : e.bindTexture(e.TEXTURE_2D, null);
		},
		spectorMetadata: {
			get: function() {
				return this.__SPECTOR_Metadata;
			},
			set: function(e) {
				this.__SPECTOR_Metadata = e, this.gl.isContextLost() || (this.webGLTexture.__SPECTOR_Metadata = e);
			}
		},
		destroy: function() {
			this.webGLTexture !== null && (this.gl.isContextLost() || this.pixels instanceof i || this.gl.deleteTexture(this.webGLTexture), this.pixels = null, this.webGLTexture = null, this.gl = null);
		}
	});
	t.exports = i;
})), cc = /* @__PURE__ */ e(((e, t) => {
	var n = c(), r = {
		36054: "Incomplete Attachment",
		36055: "Missing Attachment",
		36057: "Incomplete Dimensions",
		36061: "Framebuffer Unsupported"
	};
	t.exports = new n({
		initialize: function(e, t, n, r, i) {
			this.webGLFramebuffer = null, this.gl = e, this.width = t, this.height = n, this.renderTexture = r, this.addDepthStencilBuffer = !!i, this.createResource();
		},
		createResource: function() {
			var e = this.gl;
			if (!e.isContextLost()) {
				var t = this.renderTexture, n = 0, i = e.createFramebuffer();
				if (this.webGLFramebuffer = i, e.bindFramebuffer(e.FRAMEBUFFER, i), t.isRenderTexture = !0, t.isAlphaPremultiplied = !1, e.framebufferTexture2D(e.FRAMEBUFFER, e.COLOR_ATTACHMENT0, e.TEXTURE_2D, t.webGLTexture, 0), n = e.checkFramebufferStatus(e.FRAMEBUFFER), n !== e.FRAMEBUFFER_COMPLETE) throw Error("Framebuffer status: " + (r[n] || n));
				if (this.addDepthStencilBuffer) {
					var a = e.createRenderbuffer();
					e.bindRenderbuffer(e.RENDERBUFFER, a), e.renderbufferStorage(e.RENDERBUFFER, e.DEPTH_STENCIL, this.width, this.height), e.framebufferRenderbuffer(e.FRAMEBUFFER, e.DEPTH_STENCIL_ATTACHMENT, e.RENDERBUFFER, a);
				}
				e.bindFramebuffer(e.FRAMEBUFFER, null);
			}
		},
		destroy: function() {
			if (this.webGLFramebuffer !== null) {
				var e = this.gl;
				if (!e.isContextLost()) {
					e.bindFramebuffer(e.FRAMEBUFFER, this.webGLFramebuffer);
					var t = e.getFramebufferAttachmentParameter(e.FRAMEBUFFER, e.COLOR_ATTACHMENT0, e.FRAMEBUFFER_ATTACHMENT_OBJECT_NAME);
					t !== null && (e.framebufferTexture2D(e.FRAMEBUFFER, e.COLOR_ATTACHMENT0, e.TEXTURE_2D, null, 0), e.deleteTexture(t));
					var n = e.getFramebufferAttachmentParameter(e.FRAMEBUFFER, e.DEPTH_STENCIL_ATTACHMENT, e.FRAMEBUFFER_ATTACHMENT_OBJECT_NAME);
					n !== null && e.deleteRenderbuffer(n), e.bindFramebuffer(e.FRAMEBUFFER, null), e.deleteFramebuffer(this.webGLFramebuffer);
				}
				this.renderTexture = null, this.webGLFramebuffer = null, this.gl = null;
			}
		}
	});
})), lc = /* @__PURE__ */ e(((e, t) => {
	t.exports = new (c())({
		initialize: function(e, t, n) {
			this.webGLAttribLocation = -1, this.gl = e, this.program = t, this.name = n, this.createResource();
		},
		createResource: function() {
			if (this.program.webGLProgram === null) this.webGLAttribLocation = -1;
			else {
				var e = this.gl;
				e.isContextLost() || (this.webGLAttribLocation = e.getAttribLocation(this.program.webGLProgram, this.name));
			}
		},
		destroy: function() {
			this.gl = null, this.program = null, this.name = null, this.webGLAttribLocation = -1;
		}
	});
})), uc = /* @__PURE__ */ e(((e, t) => {
	t.exports = new (c())({
		initialize: function(e, t, n) {
			this.webGLUniformLocation = null, this.gl = e, this.program = t, this.name = n, this.createResource();
		},
		createResource: function() {
			if (this.program.webGLProgram === null) this.webGLUniformLocation = null;
			else {
				var e = this.gl;
				e.isContextLost() || (this.webGLUniformLocation = e.getUniformLocation(this.program.webGLProgram, this.name));
			}
		},
		destroy: function() {
			this.gl = null, this.program = null, this.name = null, this.webGLUniformLocation = null;
		}
	});
})), dc = /* @__PURE__ */ e(((e, t) => {
	var n = ze(), r = nt(), a = gr(), o = c(), s = i(), l = D(), u = Do(), d = Aa(), f = Ha(), p = X(), m = rc(), h = Ro(), g = Ii(), _ = Io(), v = Z(), y = ic(), b = ac(), x = oc(), S = sc(), C = cc(), w = lc(), T = uc();
	t.exports = new o({
		Extends: l,
		initialize: function(e) {
			l.call(this);
			var t = e.config, n = {
				alpha: t.transparent,
				desynchronized: t.desynchronized,
				depth: !0,
				antialias: t.antialiasGL,
				premultipliedAlpha: t.premultipliedAlpha,
				stencil: !0,
				failIfMajorPerformanceCaveat: t.failIfMajorPerformanceCaveat,
				powerPreference: t.powerPreference,
				preserveDrawingBuffer: t.preserveDrawingBuffer,
				willReadFrequently: !1
			};
			this.config = {
				clearBeforeRender: t.clearBeforeRender,
				antialias: t.antialias,
				backgroundColor: t.backgroundColor,
				contextCreation: n,
				roundPixels: t.roundPixels,
				maxTextures: t.maxTextures,
				maxTextureSize: t.maxTextureSize,
				batchSize: t.batchSize,
				maxLights: t.maxLights,
				mipmapFilter: t.mipmapFilter
			}, this.game = e, this.type = s.WEBGL, this.pipelines = null, this.width = 0, this.height = 0, this.canvas = e.canvas, this.blendModes = [], this.contextLost = !1, this.snapshotState = {
				x: 0,
				y: 0,
				width: 1,
				height: 1,
				getPixel: !1,
				callback: null,
				type: "image/png",
				encoder: .92,
				isFramebuffer: !1,
				bufferWidth: 0,
				bufferHeight: 0
			}, this.maxTextures = 0, this.textureIndexes, this.glBufferWrappers = [], this.glProgramWrappers = [], this.glTextureWrappers = [], this.glFramebufferWrappers = [], this.glAttribLocationWrappers = [], this.glUniformLocationWrappers = [], this.currentFramebuffer = null, this.fboStack = [], this.currentProgram = null, this.currentBlendMode = Infinity, this.currentScissorEnabled = !1, this.currentScissor = null, this.scissorStack = [], this.contextLostHandler = p, this.contextRestoredHandler = p, this.previousContextLostHandler = p, this.previousContextRestoredHandler = p, this.gl = null, this.supportedExtensions = null, this.instancedArraysExtension = null, this.vaoExtension = null, this.extensions = {}, this.glFormats, this.compression, this.drawingBufferHeight = 0, this.blankTexture = null, this.normalTexture = null, this.whiteTexture = null, this.maskCount = 0, this.maskStack = [], this.currentMask = {
				mask: null,
				camera: null
			}, this.currentCameraMask = {
				mask: null,
				camera: null
			}, this.glFuncMap = null, this.currentType = "", this.newType = !1, this.nextTypeMatch = !1, this.finalType = !1, this.mipmapFilter = null, this.defaultScissor = [
				0,
				0,
				0,
				0
			], this.isBooted = !1, this.renderTarget = null, this.projectionMatrix, this.projectionWidth = 0, this.projectionHeight = 0, this.maskSource = null, this.maskTarget = null, this.spector = null, this._debugCapture = !1, this.init(this.config);
		},
		init: function(e) {
			var t, n = this.game, r = this.canvas, i = e.backgroundColor;
			if (t = n.config.context ? n.config.context : r.getContext("webgl", e.contextCreation) || r.getContext("experimental-webgl", e.contextCreation), !t || t.isContextLost()) throw this.contextLost = !0, Error("WebGL unsupported");
			this.gl = t, this.setExtensions(), this.setContextHandlers(), n.context = t;
			for (var a = 0; a <= 27; a++) this.blendModes.push({
				func: [t.ONE, t.ONE_MINUS_SRC_ALPHA],
				equation: t.FUNC_ADD
			});
			return this.blendModes[1].func = [t.ONE, t.DST_ALPHA], this.blendModes[2].func = [t.DST_COLOR, t.ONE_MINUS_SRC_ALPHA], this.blendModes[3].func = [t.ONE, t.ONE_MINUS_SRC_COLOR], this.blendModes[17] = {
				func: [t.ZERO, t.ONE_MINUS_SRC_ALPHA],
				equation: t.FUNC_REVERSE_SUBTRACT
			}, this.glFormats = [
				t.BYTE,
				t.SHORT,
				t.UNSIGNED_BYTE,
				t.UNSIGNED_SHORT,
				t.FLOAT
			], this.glFuncMap = {
				mat2: {
					func: t.uniformMatrix2fv,
					length: 1,
					matrix: !0
				},
				mat3: {
					func: t.uniformMatrix3fv,
					length: 1,
					matrix: !0
				},
				mat4: {
					func: t.uniformMatrix4fv,
					length: 1,
					matrix: !0
				},
				"1f": {
					func: t.uniform1f,
					length: 1
				},
				"1fv": {
					func: t.uniform1fv,
					length: 1
				},
				"1i": {
					func: t.uniform1i,
					length: 1
				},
				"1iv": {
					func: t.uniform1iv,
					length: 1
				},
				"2f": {
					func: t.uniform2f,
					length: 2
				},
				"2fv": {
					func: t.uniform2fv,
					length: 1
				},
				"2i": {
					func: t.uniform2i,
					length: 2
				},
				"2iv": {
					func: t.uniform2iv,
					length: 1
				},
				"3f": {
					func: t.uniform3f,
					length: 3
				},
				"3fv": {
					func: t.uniform3fv,
					length: 1
				},
				"3i": {
					func: t.uniform3i,
					length: 3
				},
				"3iv": {
					func: t.uniform3iv,
					length: 1
				},
				"4f": {
					func: t.uniform4f,
					length: 4
				},
				"4fv": {
					func: t.uniform4fv,
					length: 1
				},
				"4i": {
					func: t.uniform4i,
					length: 4
				},
				"4iv": {
					func: t.uniform4iv,
					length: 1
				}
			}, e.maxTextures && e.maxTextures !== -1 || (e.maxTextures = t.getParameter(t.MAX_TEXTURE_IMAGE_UNITS)), e.maxTextureSize ||= t.getParameter(t.MAX_TEXTURE_SIZE), this.compression = this.getCompressedTextures(), t.disable(t.DEPTH_TEST), t.disable(t.CULL_FACE), t.enable(t.BLEND), t.clearColor(i.redGL, i.greenGL, i.blueGL, i.alphaGL), t.clear(t.COLOR_BUFFER_BIT), [
				"NEAREST",
				"LINEAR",
				"NEAREST_MIPMAP_NEAREST",
				"LINEAR_MIPMAP_NEAREST",
				"NEAREST_MIPMAP_LINEAR",
				"LINEAR_MIPMAP_LINEAR"
			].indexOf(e.mipmapFilter) !== -1 && (this.mipmapFilter = t[e.mipmapFilter]), this.maxTextures = v.checkShaderMax(t, e.maxTextures), this.textureIndexes = [], this.createTemporaryTextures(), this.pipelines = new m(this), this.setBlendMode(s.BlendModes.NORMAL), this.projectionMatrix = new f().identity(), n.textures.once(_.READY, this.boot, this), this;
		},
		boot: function() {
			var e = this.game, t = this.pipelines, n = e.scale.baseSize, r = n.width, i = n.height;
			this.width = r, this.height = i, this.isBooted = !0, this.renderTarget = new h(this, r, i, 1, 0, !0, !0), this.maskTarget = new h(this, r, i, 1, 0, !0, !0), this.maskSource = new h(this, r, i, 1, 0, !0, !0);
			var a = e.config;
			t.boot(a.pipeline, a.defaultPipeline, a.autoMobilePipeline), this.blankTexture = e.textures.getFrame("__DEFAULT").glTexture, this.normalTexture = e.textures.getFrame("__NORMAL").glTexture, this.whiteTexture = e.textures.getFrame("__WHITE").glTexture;
			var o = this.gl;
			o.bindFramebuffer(o.FRAMEBUFFER, null), o.enable(o.SCISSOR_TEST), e.scale.on(g.RESIZE, this.onResize, this), this.resize(r, i);
		},
		setExtensions: function() {
			var e = this.gl, t = e.getSupportedExtensions();
			this.supportedExtensions = t;
			var n = "ANGLE_instanced_arrays";
			this.instancedArraysExtension = t.indexOf(n) > -1 ? e.getExtension(n) : null;
			var r = "OES_vertex_array_object";
			this.vaoExtension = t.indexOf(r) > -1 ? e.getExtension(r) : null;
		},
		setContextHandlers: function(e, t) {
			this.previousContextLostHandler && this.canvas.removeEventListener("webglcontextlost", this.previousContextLostHandler, !1), this.previousContextRestoredHandler && this.canvas.removeEventListener("webglcontextlost", this.previousContextRestoredHandler, !1), this.contextLostHandler = typeof e == "function" ? e.bind(this) : this.dispatchContextLost.bind(this), this.contextRestoredHandler = typeof t == "function" ? t.bind(this) : this.dispatchContextRestored.bind(this), this.canvas.addEventListener("webglcontextlost", this.contextLostHandler, !1), this.canvas.addEventListener("webglcontextrestored", this.contextRestoredHandler, !1), this.previousContextLostHandler = this.contextLostHandler, this.previousContextRestoredHandler = this.contextRestoredHandler;
		},
		dispatchContextLost: function(e) {
			this.contextLost = !0, console && console.warn("WebGL Context lost. Renderer disabled"), this.emit(u.LOSE_WEBGL, this), e.preventDefault();
		},
		dispatchContextRestored: function(e) {
			var t = this.gl;
			if (t.isContextLost()) console && console.log("WebGL Context restored, but context is still lost");
			else {
				this.currentProgram = null, this.currentFramebuffer = null, this.setBlendMode(s.BlendModes.NORMAL), t.disable(t.BLEND), t.disable(t.DEPTH_TEST), t.enable(t.CULL_FACE), this.compression = this.getCompressedTextures();
				var r = function(e) {
					e.createResource();
				};
				n(this.glTextureWrappers, r), n(this.glBufferWrappers, r), n(this.glFramebufferWrappers, r), n(this.glProgramWrappers, r), n(this.glAttribLocationWrappers, r), n(this.glUniformLocationWrappers, r), this.createTemporaryTextures(), this.pipelines.restoreContext(), this.resize(this.game.scale.baseSize.width, this.game.scale.baseSize.height), this.setExtensions(), this.contextLost = !1, console && console.warn("WebGL Context restored. Renderer running again."), this.emit(u.RESTORE_WEBGL, this), e.preventDefault();
			}
		},
		createTemporaryTextures: function() {
			for (var e = this.gl, t = 0; t < this.maxTextures; t++) {
				var n = e.createTexture();
				e.activeTexture(e.TEXTURE0 + t), e.bindTexture(e.TEXTURE_2D, n), e.texImage2D(e.TEXTURE_2D, 0, e.RGBA, 1, 1, 0, e.RGBA, e.UNSIGNED_BYTE, new Uint8Array([
					0,
					0,
					255,
					255
				])), this.textureIndexes.push(t);
			}
		},
		captureFrame: function(e, t) {
			e === void 0 && (e = !1), t === void 0 && (t = !1);
		},
		captureNextFrame: function() {},
		getFps: function() {},
		log: function() {},
		startCapture: function(e, t, n) {
			e === void 0 && (e = 0), t === void 0 && (t = !1), n === void 0 && (n = !1);
		},
		stopCapture: function() {},
		onCapture: function(e) {},
		onResize: function(e, t) {
			(t.width !== this.width || t.height !== this.height) && this.resize(t.width, t.height);
		},
		beginCapture: function(e, t) {
			e === void 0 && (e = this.width), t === void 0 && (t = this.height), this.renderTarget.bind(!0, e, t), this.setProjectionMatrix(e, t);
		},
		endCapture: function() {
			return this.renderTarget.unbind(!0), this.resetProjectionMatrix(), this.renderTarget;
		},
		resize: function(e, t) {
			var n = this.gl;
			return this.width = e, this.height = t, this.setProjectionMatrix(e, t), n.viewport(0, 0, e, t), this.drawingBufferHeight = n.drawingBufferHeight, n.scissor(0, n.drawingBufferHeight - t, e, t), this.defaultScissor[2] = e, this.defaultScissor[3] = t, this.emit(u.RESIZE, e, t), this;
		},
		getCompressedTextures: function() {
			var e = "WEBGL_compressed_texture_", t = "WEBKIT_" + e, n = "EXT_texture_compression_", r = function(r, i) {
				var a = r.getExtension(e + i) || r.getExtension(t + i) || r.getExtension(n + i);
				if (a) {
					var o = {};
					for (var s in a) o[a[s]] = s;
					return o;
				}
			}, i = this.gl;
			return {
				ETC: r(i, "etc"),
				ETC1: r(i, "etc1"),
				ATC: r(i, "atc"),
				ASTC: r(i, "astc"),
				BPTC: r(i, "bptc"),
				RGTC: r(i, "rgtc"),
				PVRTC: r(i, "pvrtc"),
				S3TC: r(i, "s3tc"),
				S3TCSRGB: r(i, "s3tc_srgb"),
				IMG: !0
			};
		},
		getCompressedTextureName: function(e, t) {
			var n = this.compression[e.toUpperCase()];
			if (t in n) return n[t];
		},
		supportsCompressedTexture: function(e, t) {
			var n = this.compression[e.toUpperCase()];
			return n ? !t || t in n : !1;
		},
		getAspectRatio: function() {
			return this.width / this.height;
		},
		setProjectionMatrix: function(e, t) {
			return (e !== this.projectionWidth || t !== this.projectionHeight) && (this.projectionWidth = e, this.projectionHeight = t, this.projectionMatrix.ortho(0, e, t, 0, -1e3, 1e3)), this;
		},
		resetProjectionMatrix: function() {
			return this.setProjectionMatrix(this.width, this.height);
		},
		hasExtension: function(e) {
			return this.supportedExtensions ? this.supportedExtensions.indexOf(e) : !1;
		},
		getExtension: function(e) {
			return this.hasExtension(e) ? (e in this.extensions || (this.extensions[e] = this.gl.getExtension(e)), this.extensions[e]) : null;
		},
		flush: function() {
			this.pipelines.flush();
		},
		pushScissor: function(e, t, n, r, i) {
			i === void 0 && (i = this.drawingBufferHeight);
			var a = this.scissorStack, o = [
				e,
				t,
				n,
				r
			];
			return a.push(o), this.setScissor(e, t, n, r, i), this.currentScissor = o, o;
		},
		setScissor: function(e, t, n, r, i) {
			i === void 0 && (i = this.drawingBufferHeight);
			var a = this.gl, o = this.currentScissor, s = n > 0 && r > 0;
			if (o && s) {
				var c = o[0], l = o[1], u = o[2], d = o[3];
				s = c !== e || l !== t || u !== n || d !== r;
			}
			s && (this.flush(), a.scissor(e, i - t - r, n, r));
		},
		resetScissor: function() {
			var e = this.gl;
			e.enable(e.SCISSOR_TEST);
			var t = this.currentScissor;
			if (t) {
				var n = t[0], r = t[1], i = t[2], a = t[3];
				i > 0 && a > 0 && e.scissor(n, this.drawingBufferHeight - r - a, i, a);
			}
		},
		popScissor: function() {
			var e = this.scissorStack;
			e.pop();
			var t = e[e.length - 1];
			t && this.setScissor(t[0], t[1], t[2], t[3]), this.currentScissor = t;
		},
		hasActiveStencilMask: function() {
			var e = this.currentMask.mask, t = this.currentCameraMask.mask;
			return e && e.isStencil || t && t.isStencil;
		},
		resetViewport: function() {
			var e = this.gl;
			e.viewport(0, 0, this.width, this.height), this.drawingBufferHeight = e.drawingBufferHeight;
		},
		setBlendMode: function(e, t) {
			t === void 0 && (t = !1);
			var n = this.gl, r = this.blendModes[e];
			return t || e !== s.BlendModes.SKIP_CHECK && this.currentBlendMode !== e ? (this.flush(), n.enable(n.BLEND), n.blendEquation(r.equation), r.func.length > 2 ? n.blendFuncSeparate(r.func[0], r.func[1], r.func[2], r.func[3]) : n.blendFunc(r.func[0], r.func[1]), this.currentBlendMode = e, !0) : !1;
		},
		addBlendMode: function(e, t) {
			return this.blendModes.push({
				func: e,
				equation: t
			}) - 1;
		},
		updateBlendMode: function(e, t, n) {
			return this.blendModes[e] && (this.blendModes[e].func = t, n && (this.blendModes[e].equation = n)), this;
		},
		removeBlendMode: function(e) {
			return e > 17 && this.blendModes[e] && this.blendModes.splice(e, 1), this;
		},
		pushFramebuffer: function(e, t, n, r, i) {
			return e === this.currentFramebuffer ? this : (this.fboStack.push(e), this.setFramebuffer(e, t, n, r, i));
		},
		setFramebuffer: function(e, t, n, r, i) {
			if (t === void 0 && (t = !1), n === void 0 && (n = !0), r === void 0 && (r = null), i === void 0 && (i = !1), e === this.currentFramebuffer) return this;
			var a = this.gl, o = this.width, s = this.height;
			return e && e.renderTexture && n ? (o = e.renderTexture.width, s = e.renderTexture.height) : this.flush(), e ? a.bindFramebuffer(a.FRAMEBUFFER, e.webGLFramebuffer) : a.bindFramebuffer(a.FRAMEBUFFER, null), n && a.viewport(0, 0, o, s), r && a.framebufferTexture2D(a.FRAMEBUFFER, a.COLOR_ATTACHMENT0, a.TEXTURE_2D, r.webGLTexture, 0), i && (a.clearColor(0, 0, 0, 0), a.clear(a.COLOR_BUFFER_BIT)), t && (e ? (this.drawingBufferHeight = s, this.pushScissor(0, 0, o, s)) : (this.drawingBufferHeight = this.height, this.popScissor())), this.currentFramebuffer = e, this;
		},
		popFramebuffer: function(e, t) {
			e === void 0 && (e = !1), t === void 0 && (t = !0);
			var n = this.fboStack;
			n.pop();
			var r = n[n.length - 1];
			return r ||= null, this.setFramebuffer(r, e, t), r;
		},
		restoreFramebuffer: function(e, t) {
			e === void 0 && (e = !1), t === void 0 && (t = !0);
			var n = this.fboStack, r = n[n.length - 1];
			r ||= null, this.currentFramebuffer = null, this.setFramebuffer(r, e, t);
		},
		setProgram: function(e) {
			return e !== this.currentProgram && (this.flush(), this.gl.useProgram(e.webGLProgram), this.currentProgram = e, !0);
		},
		resetProgram: function() {
			return this.gl.useProgram(this.currentProgram.webGLProgramWrapper), this;
		},
		createTextureFromSource: function(e, t, n, r, i) {
			i === void 0 && (i = !1);
			var a = this.gl, o = a.NEAREST, c = a.NEAREST, l = a.CLAMP_TO_EDGE, u = null;
			t = e ? e.width : t, n = e ? e.height : n;
			var f = d(t, n);
			if (f && !i && (l = a.REPEAT), r === s.ScaleModes.LINEAR && this.config.antialias) {
				var p = e && e.compressed, m = !p && f || p && e.mipmaps.length > 1;
				o = this.mipmapFilter && m ? this.mipmapFilter : a.LINEAR, c = a.LINEAR;
			}
			return u = !e && typeof t == "number" && typeof n == "number" ? this.createTexture2D(0, o, c, l, l, a.RGBA, null, t, n) : this.createTexture2D(0, o, c, l, l, a.RGBA, e), u;
		},
		createTexture2D: function(e, t, n, r, i, a, o, s, c, l, u, d) {
			typeof s != "number" && (s = o ? o.width : 1), typeof c != "number" && (c = o ? o.height : 1);
			var f = new S(this.gl, e, t, n, r, i, a, o, s, c, l, u, d);
			return this.glTextureWrappers.push(f), f;
		},
		createFramebuffer: function(e, t, n, r) {
			this.currentFramebuffer = null;
			var i = new C(this.gl, e, t, n, r);
			return this.glFramebufferWrappers.push(i), i;
		},
		beginBitmapMask: function(e, t) {
			this.gl && (this.flush(), this.maskTarget.bind(!0), this.currentCameraMask.mask !== e && (this.currentMask.mask = e, this.currentMask.camera = t));
		},
		drawBitmapMask: function(e, t, n) {
			this.flush(), this.maskSource.bind(), this.setBlendMode(0, !0), e.renderWebGL(this, e, t), this.maskSource.unbind(!0), this.maskTarget.unbind();
			var r = this.gl, i = this.getCurrentStencilMask();
			i ? (r.enable(r.STENCIL_TEST), i.mask.applyStencil(this, i.camera, !0)) : this.currentMask.mask = null, this.pipelines.set(n), r.activeTexture(r.TEXTURE0), r.bindTexture(r.TEXTURE_2D, this.maskTarget.texture.webGLTexture), r.activeTexture(r.TEXTURE1), r.bindTexture(r.TEXTURE_2D, this.maskSource.texture.webGLTexture);
		},
		createProgram: function(e, t) {
			var n = new x(this.gl, e, t);
			return this.glProgramWrappers.push(n), n;
		},
		createVertexBuffer: function(e, t) {
			var n = this.gl, r = new b(n, e, n.ARRAY_BUFFER, t);
			return this.glBufferWrappers.push(r), r;
		},
		createAttribLocation: function(e, t) {
			var n = new w(this.gl, e, t);
			return this.glAttribLocationWrappers.push(n), n;
		},
		createUniformLocation: function(e, t) {
			var n = new T(this.gl, e, t);
			return this.glUniformLocationWrappers.push(n), n;
		},
		createIndexBuffer: function(e, t) {
			var n = this.gl, r = new b(n, e, n.ELEMENT_ARRAY_BUFFER, t);
			return this.glBufferWrappers.push(r), r;
		},
		deleteTexture: function(e) {
			if (e) return r(this.glTextureWrappers, e), e.destroy(), this;
		},
		deleteFramebuffer: function(e) {
			return e && (r(this.fboStack, e), r(this.glFramebufferWrappers, e), e.destroy()), this;
		},
		deleteProgram: function(e) {
			return e && (r(this.glProgramWrappers, e), e.destroy()), this;
		},
		deleteAttribLocation: function(e) {
			return e && (r(this.glAttribLocationWrappers, e), e.destroy()), this;
		},
		deleteUniformLocation: function(e) {
			return e && (r(this.glUniformLocationWrappers, e), e.destroy()), this;
		},
		deleteBuffer: function(e) {
			return e && (r(this.glBufferWrappers, e), e.destroy()), this;
		},
		preRenderCamera: function(e) {
			var t = e.x, n = e.y, r = e.width, i = e.height, o = e.backgroundColor;
			e.emit(a.PRE_RENDER, e), this.pipelines.preBatchCamera(e), this.pushScissor(t, n, r, i), e.mask && (this.currentCameraMask.mask = e.mask, this.currentCameraMask.camera = e._maskCamera, e.mask.preRenderWebGL(this, e, e._maskCamera)), o.alphaGL > 0 && this.pipelines.setMulti().drawFillRect(t, n, r, i, v.getTintFromFloats(o.blueGL, o.greenGL, o.redGL, 1), o.alphaGL);
		},
		getCurrentStencilMask: function() {
			var e = null, t = this.maskStack, n = this.currentCameraMask;
			return t.length > 0 ? e = t[t.length - 1] : n.mask && n.mask.isStencil && (e = n), e;
		},
		postRenderCamera: function(e) {
			var t = e.flashEffect, n = e.fadeEffect;
			if (t.isRunning || n.isRunning || n.isComplete) {
				var r = this.pipelines.setMulti();
				t.postRenderWebGL(r, v.getTintFromFloats), n.postRenderWebGL(r, v.getTintFromFloats);
			}
			e.dirty = !1, this.popScissor(), e.mask && (this.currentCameraMask.mask = null, e.mask.postRenderWebGL(this, e._maskCamera)), this.pipelines.postBatchCamera(e), e.emit(a.POST_RENDER, e);
		},
		preRender: function() {
			if (!this.contextLost) {
				var e = this.gl;
				if (e.bindFramebuffer(e.FRAMEBUFFER, null), this.emit(u.PRE_RENDER_CLEAR), this.config.clearBeforeRender) {
					var t = this.config.backgroundColor;
					e.clearColor(t.redGL, t.greenGL, t.blueGL, t.alphaGL), e.clear(e.COLOR_BUFFER_BIT | e.DEPTH_BUFFER_BIT | e.STENCIL_BUFFER_BIT);
				}
				e.enable(e.SCISSOR_TEST), this.currentScissor = this.defaultScissor, this.scissorStack.length = 0, this.scissorStack.push(this.currentScissor), this.game.scene.customViewports && e.scissor(0, this.drawingBufferHeight - this.height, this.width, this.height), this.currentMask.mask = null, this.currentCameraMask.mask = null, this.maskStack.length = 0, this.emit(u.PRE_RENDER);
			}
		},
		render: function(e, t, n) {
			if (!this.contextLost) {
				var r = t.length;
				if (this.emit(u.RENDER, e, n), this.preRenderCamera(n), r === 0) this.setBlendMode(s.BlendModes.NORMAL), this.postRenderCamera(n);
				else {
					this.currentType = "";
					for (var i = this.currentMask, a = 0; a < r; a++) {
						this.finalType = a === r - 1;
						var o = t[a], c = o.mask;
						i = this.currentMask, i.mask && i.mask !== c && i.mask.postRenderWebGL(this, i.camera), c && i.mask !== c && c.preRenderWebGL(this, o, n), o.blendMode !== this.currentBlendMode && this.setBlendMode(o.blendMode);
						var l = o.type;
						l !== this.currentType && (this.newType = !0, this.currentType = l), this.nextTypeMatch = !this.finalType && t[a + 1].type === this.currentType, o.renderWebGL(this, o, n), this.newType = !1;
					}
					i = this.currentMask, i.mask && i.mask.postRenderWebGL(this, i.camera), this.setBlendMode(s.BlendModes.NORMAL), this.postRenderCamera(n);
				}
			}
		},
		postRender: function() {
			if (!this.contextLost) {
				this.flush(), this.emit(u.POST_RENDER);
				var e = this.snapshotState;
				e.callback &&= (y(this.gl, e), null);
			}
		},
		clearStencilMask: function() {
			this.gl.disable(this.gl.STENCIL_TEST);
		},
		restoreStencilMask: function() {
			var e = this.gl, t = this.getCurrentStencilMask();
			if (t) {
				var n = t.mask;
				e.enable(e.STENCIL_TEST), n.invertAlpha ? e.stencilFunc(e.NOTEQUAL, n.level, 255) : e.stencilFunc(e.EQUAL, n.level, 255);
			}
		},
		snapshot: function(e, t, n) {
			return this.snapshotArea(0, 0, this.gl.drawingBufferWidth, this.gl.drawingBufferHeight, e, t, n);
		},
		snapshotArea: function(e, t, n, r, i, a, o) {
			var s = this.snapshotState;
			return s.callback = i, s.type = a, s.encoder = o, s.getPixel = !1, s.x = e, s.y = t, s.width = n, s.height = r, this;
		},
		snapshotPixel: function(e, t, n) {
			return this.snapshotArea(e, t, 1, 1, n), this.snapshotState.getPixel = !0, this;
		},
		snapshotFramebuffer: function(e, t, n, r, i, a, o, s, c, l, u) {
			i === void 0 && (i = !1), a === void 0 && (a = 0), o === void 0 && (o = 0), s === void 0 && (s = t), c === void 0 && (c = n), l === "pixel" && (i = !0, l = "image/png");
			var d = this.currentFramebuffer;
			this.snapshotArea(a, o, s, c, r, l, u);
			var f = this.snapshotState;
			return f.getPixel = i, f.isFramebuffer = !0, f.bufferWidth = t, f.bufferHeight = n, f.width = Math.min(f.width, t), f.height = Math.min(f.height, n), this.setFramebuffer(e), y(this.gl, f), this.setFramebuffer(d), f.callback = null, f.isFramebuffer = !1, this;
		},
		canvasToTexture: function(e, t, n, r) {
			n === void 0 && (n = !1), r === void 0 && (r = !1);
			var i = this.gl, a = i.NEAREST, o = i.NEAREST, s = e.width, c = e.height, l = i.CLAMP_TO_EDGE, u = d(s, c);
			return !n && u && (l = i.REPEAT), this.config.antialias && (a = u && this.mipmapFilter ? this.mipmapFilter : i.LINEAR, o = i.LINEAR), t ? (t.update(e, s, c, r, l, l, a, o, t.format), t) : this.createTexture2D(0, a, o, l, l, i.RGBA, e, s, c, !0, !1, r);
		},
		createCanvasTexture: function(e, t, n) {
			return t === void 0 && (t = !1), n === void 0 && (n = !1), this.canvasToTexture(e, null, t, n);
		},
		updateCanvasTexture: function(e, t, n, r) {
			return n === void 0 && (n = !1), r === void 0 && (r = !1), this.canvasToTexture(e, t, r, n);
		},
		videoToTexture: function(e, t, n, r) {
			n === void 0 && (n = !1), r === void 0 && (r = !1);
			var i = this.gl, a = i.NEAREST, o = i.NEAREST, s = e.videoWidth, c = e.videoHeight, l = i.CLAMP_TO_EDGE, u = d(s, c);
			return !n && u && (l = i.REPEAT), this.config.antialias && (a = u && this.mipmapFilter ? this.mipmapFilter : i.LINEAR, o = i.LINEAR), t ? (t.update(e, s, c, r, l, l, a, o, t.format), t) : this.createTexture2D(0, a, o, l, l, i.RGBA, e, s, c, !0, !0, r);
		},
		createVideoTexture: function(e, t, n) {
			return t === void 0 && (t = !1), n === void 0 && (n = !1), this.videoToTexture(e, null, t, n);
		},
		updateVideoTexture: function(e, t, n, r) {
			return n === void 0 && (n = !1), r === void 0 && (r = !1), this.videoToTexture(e, t, r, n);
		},
		createUint8ArrayTexture: function(e, t, n) {
			var r = this.gl, i = r.NEAREST, a = r.NEAREST, o = r.CLAMP_TO_EDGE;
			return d(t, n) && (o = r.REPEAT), this.createTexture2D(0, i, a, o, o, r.RGBA, e, t, n);
		},
		setTextureFilter: function(e, t) {
			var n = this.gl, r = t === 0 ? n.LINEAR : n.NEAREST;
			n.activeTexture(n.TEXTURE0);
			var i = n.getParameter(n.TEXTURE_BINDING_2D);
			return n.bindTexture(n.TEXTURE_2D, e.webGLTexture), n.texParameteri(n.TEXTURE_2D, n.TEXTURE_MIN_FILTER, r), n.texParameteri(n.TEXTURE_2D, n.TEXTURE_MAG_FILTER, r), e.minFilter = r, e.magFilter = r, i && n.bindTexture(n.TEXTURE_2D, i), this;
		},
		getMaxTextureSize: function() {
			return this.config.maxTextureSize;
		},
		destroy: function() {
			this.canvas.removeEventListener("webglcontextlost", this.contextLostHandler, !1), this.canvas.removeEventListener("webglcontextrestored", this.contextRestoredHandler, !1);
			var e = function(e) {
				e.destroy();
			};
			n(this.glAttribLocationWrappers, e), n(this.glBufferWrappers, e), n(this.glFramebufferWrappers, e), n(this.glProgramWrappers, e), n(this.glTextureWrappers, e), n(this.glUniformLocationWrappers, e), this.maskTarget.destroy(), this.maskSource.destroy(), this.pipelines.destroy(), this.removeAllListeners(), this.fboStack = [], this.maskStack = [], this.extensions = {}, this.textureIndexes = [], this.gl = null, this.game = null, this.canvas = null, this.contextLost = !0, this.currentMask = null, this.currentCameraMask = null;
		}
	});
})), fc = /* @__PURE__ */ e(((e, t) => {
	var n = yo(), r = ft(), a = i(), o = pt();
	t.exports = function(e) {
		var t = e.config;
		if ((t.customEnvironment || t.canvas) && t.renderType === a.AUTO) throw Error("Must set explicit renderType in custom environment");
		if (!t.customEnvironment && !t.canvas && t.renderType !== a.HEADLESS) {
			if (t.renderType === a.AUTO && (t.renderType = o.webGL ? a.WEBGL : a.CANVAS), t.renderType === a.WEBGL) {
				if (!o.webGL) throw Error("Cannot create WebGL context, aborting.");
			} else if (t.renderType === a.CANVAS) {
				if (!o.canvas) throw Error("Cannot create Canvas context, aborting.");
			} else throw Error("Unknown value for renderer type: " + t.renderType);
		}
		t.antialias || r.disableSmoothing();
		var i = e.scale.baseSize, s = i.width, c = i.height;
		if (t.canvas ? (e.canvas = t.canvas, e.canvas.width = s, e.canvas.height = c) : e.canvas = r.create(e, s, c, t.renderType), t.canvasStyle && (e.canvas.style = t.canvasStyle), t.antialias || n.setCrisp(e.canvas), t.renderType !== a.HEADLESS) {
			var l = Lo(), u = dc();
			t.renderType === a.WEBGL ? e.renderer = new u(e) : (e.renderer = new l(e), e.context = e.renderer.gameContext);
		}
	};
})), pc = /* @__PURE__ */ e(((e, t) => {
	var n = i();
	t.exports = function(e) {
		var t = e.config;
		if (!t.hideBanner) {
			var r = "WebGL";
			t.renderType === n.CANVAS ? r = "Canvas" : t.renderType === n.HEADLESS && (r = "Headless");
			var i = t.audio, a = e.device.audio, o = a.webAudio && !i.disableWebAudio ? "Web Audio" : i.noAudio || !a.webAudio && !a.audioData ? "No Audio" : "HTML5 Audio";
			if (e.device.browser.ie) window.console && console.log("Phaser v" + n.VERSION + " / https://phaser.io");
			else {
				var s = "", c = [s];
				if (Array.isArray(t.bannerBackgroundColor)) {
					var l;
					t.bannerBackgroundColor.forEach(function(e) {
						s = s.concat("%c "), c.push("background: " + e), l = e;
					}), c[c.length - 1] = "color: " + t.bannerTextColor + "; background: " + l;
				} else s = s.concat("%c "), c.push("color: " + t.bannerTextColor + "; background: " + t.bannerBackgroundColor);
				c.push("background: transparent"), t.gameTitle && (s = s.concat(t.gameTitle), t.gameVersion && (s = s.concat(" v" + t.gameVersion)), t.hidePhaser || (s = s.concat(" / "))), t.hidePhaser || (s = s.concat("Phaser v" + n.VERSION + " (" + r + " | " + o + ")")), s = s.concat(" %c " + t.gameURL), c[0] = s, console.log.apply(console, c);
			}
		}
	};
})), mc = /* @__PURE__ */ e(((e, t) => {
	var n = c(), r = X();
	t.exports = new n({
		initialize: function() {
			this.isRunning = !1, this.callback = r, this.isSetTimeOut = !1, this.timeOutID = null, this.delay = 0;
			var e = this;
			this.step = function t(n) {
				e.callback(n), e.isRunning && (e.timeOutID = window.requestAnimationFrame(t));
			}, this.stepTimeout = function t() {
				e.isRunning && (e.timeOutID = window.setTimeout(t, e.delay)), e.callback(window.performance.now());
			};
		},
		start: function(e, t, n) {
			this.isRunning || (this.callback = e, this.isSetTimeOut = t, this.delay = n, this.isRunning = !0, this.timeOutID = t ? window.setTimeout(this.stepTimeout, 0) : window.requestAnimationFrame(this.step));
		},
		stop: function() {
			this.isRunning = !1, this.isSetTimeOut ? clearTimeout(this.timeOutID) : window.cancelAnimationFrame(this.timeOutID);
		},
		destroy: function() {
			this.stop(), this.callback = r;
		}
	});
})), hc = /* @__PURE__ */ e(((e, t) => {
	var n = c(), r = C(), i = X(), a = mc();
	t.exports = new n({
		initialize: function(e, t) {
			this.game = e, this.raf = new a(), this.started = !1, this.running = !1, this.minFps = r(t, "min", 5), this.targetFps = r(t, "target", 60), this.fpsLimit = r(t, "limit", 0), this.hasFpsLimit = this.fpsLimit > 0, this._limitRate = this.hasFpsLimit ? 1e3 / this.fpsLimit : 0, this._min = 1e3 / this.minFps, this._target = 1e3 / this.targetFps, this.actualFps = this.targetFps, this.nextFpsUpdate = 0, this.framesThisSecond = 0, this.callback = i, this.forceSetTimeOut = r(t, "forceSetTimeOut", !1), this.time = 0, this.startTime = 0, this.lastTime = 0, this.frame = 0, this.inFocus = !0, this.pauseDuration = 0, this._pauseTime = 0, this._coolDown = 0, this.delta = 0, this.deltaIndex = 0, this.deltaHistory = [], this.deltaSmoothingMax = r(t, "deltaHistory", 10), this.panicMax = r(t, "panicMax", 120), this.rawDelta = 0, this.now = 0, this.smoothStep = r(t, "smoothStep", !0);
		},
		blur: function() {
			this.inFocus = !1;
		},
		focus: function() {
			this.inFocus = !0, this.resetDelta();
		},
		pause: function() {
			this._pauseTime = window.performance.now();
		},
		resume: function() {
			this.resetDelta(), this.pauseDuration = this.time - this._pauseTime, this.startTime += this.pauseDuration;
		},
		resetDelta: function() {
			var e = window.performance.now();
			this.time = e, this.lastTime = e, this.nextFpsUpdate = e + 1e3, this.framesThisSecond = 0;
			for (var t = 0; t < this.deltaSmoothingMax; t++) this.deltaHistory[t] = Math.min(this._target, this.deltaHistory[t]);
			this.delta = 0, this.deltaIndex = 0, this._coolDown = this.panicMax;
		},
		start: function(e) {
			if (this.started) return this;
			this.started = !0, this.running = !0;
			for (var t = 0; t < this.deltaSmoothingMax; t++) this.deltaHistory[t] = this._target;
			this.resetDelta(), this.startTime = window.performance.now(), this.callback = e;
			var n = this.hasFpsLimit ? this.stepLimitFPS.bind(this) : this.step.bind(this);
			this.raf.start(n, this.forceSetTimeOut, this._target);
		},
		smoothDelta: function(e) {
			var t = this.deltaIndex, n = this.deltaHistory, r = this.deltaSmoothingMax;
			(this._coolDown > 0 || !this.inFocus) && (this._coolDown--, e = Math.min(e, this._target)), e > this._min && (e = n[t], e = Math.min(e, this._min)), n[t] = e, this.deltaIndex++, this.deltaIndex >= r && (this.deltaIndex = 0);
			for (var i = 0, a = 0; a < r; a++) i += n[a];
			return i /= r, i;
		},
		updateFPS: function(e) {
			this.actualFps = .25 * this.framesThisSecond + .75 * this.actualFps, this.nextFpsUpdate = e + 1e3, this.framesThisSecond = 0;
		},
		stepLimitFPS: function(e) {
			this.now = e;
			var t = Math.max(0, e - this.lastTime);
			this.rawDelta = t, this.time += this.rawDelta, this.smoothStep && (t = this.smoothDelta(t)), this.delta += t, e >= this.nextFpsUpdate && this.updateFPS(e), this.framesThisSecond++, this.delta >= this._limitRate && (this.callback(e, this.delta), this.delta = 0), this.lastTime = e, this.frame++;
		},
		step: function(e) {
			this.now = e;
			var t = Math.max(0, e - this.lastTime);
			this.rawDelta = t, this.time += this.rawDelta, this.smoothStep && (t = this.smoothDelta(t)), this.delta = t, e >= this.nextFpsUpdate && this.updateFPS(e), this.framesThisSecond++, this.callback(e, t), this.lastTime = e, this.frame++;
		},
		tick: function() {
			var e = window.performance.now();
			this.hasFpsLimit ? this.stepLimitFPS(e) : this.step(e);
		},
		sleep: function() {
			this.running &&= (this.raf.stop(), !1);
		},
		wake: function(e) {
			e === void 0 && (e = !1);
			var t = window.performance.now();
			if (!this.running) {
				e && (this.startTime += -this.lastTime + (this.lastTime + t));
				var n = this.hasFpsLimit ? this.stepLimitFPS.bind(this) : this.step.bind(this);
				this.raf.start(n, this.forceSetTimeOut, this._target), this.running = !0, this.nextFpsUpdate = t + 1e3, this.framesThisSecond = 0, this.fpsLimitTriggered = !1, this.tick();
			}
		},
		getDuration: function() {
			return Math.round(this.lastTime - this.startTime) / 1e3;
		},
		getDurationMS: function() {
			return Math.round(this.lastTime - this.startTime);
		},
		stop: function() {
			return this.running = !1, this.started = !1, this.raf.stop(), this;
		},
		destroy: function() {
			this.stop(), this.raf.destroy(), this.raf = null, this.game = null, this.callback = null;
		}
	});
})), gc = /* @__PURE__ */ e(((e, t) => {
	var n = B();
	t.exports = function(e) {
		var t, r = e.events;
		document.hidden === void 0 ? [
			"webkit",
			"moz",
			"ms"
		].forEach(function(e) {
			document[e + "Hidden"] !== void 0 && (document.hidden = function() {
				return document[e + "Hidden"];
			}, t = e + "visibilitychange");
		}) : t = "visibilitychange", t && document.addEventListener(t, function(e) {
			document.hidden || e.type === "pause" ? r.emit(n.HIDDEN) : r.emit(n.VISIBLE);
		}, !1), window.onblur = function() {
			r.emit(n.BLUR);
		}, window.onfocus = function() {
			r.emit(n.FOCUS);
		}, window.focus && e.config.autoFocus && window.focus();
	};
})), _c = /* @__PURE__ */ e(((e, t) => {
	t.exports = {
		Config: vo(),
		CreateRenderer: fc(),
		DebugHeader: pc(),
		Events: B(),
		TimeStep: hc(),
		VisibilityHandler: gc()
	};
})), vc = /* @__PURE__ */ e(((e, t) => {
	t.exports = "changedata";
})), yc = /* @__PURE__ */ e(((e, t) => {
	t.exports = "changedata-";
})), bc = /* @__PURE__ */ e(((e, t) => {
	t.exports = "destroy";
})), xc = /* @__PURE__ */ e(((e, t) => {
	t.exports = "removedata";
})), Sc = /* @__PURE__ */ e(((e, t) => {
	t.exports = "setdata";
})), Cc = /* @__PURE__ */ e(((e, t) => {
	t.exports = {
		CHANGE_DATA: vc(),
		CHANGE_DATA_KEY: yc(),
		DESTROY: bc(),
		REMOVE_DATA: xc(),
		SET_DATA: Sc()
	};
})), wc = /* @__PURE__ */ e(((e, t) => {
	var n = c(), r = Cc();
	t.exports = new n({
		initialize: function(e, t) {
			this.parent = e, this.events = t, t || (this.events = e.events ? e.events : e), this.list = {}, this.values = {}, this._frozen = !1, !e.hasOwnProperty("sys") && this.events && this.events.once(r.DESTROY, this.destroy, this);
		},
		get: function(e) {
			var t = this.list;
			if (Array.isArray(e)) {
				for (var n = [], r = 0; r < e.length; r++) n.push(t[e[r]]);
				return n;
			}
			return t[e];
		},
		getAll: function() {
			var e = {};
			for (var t in this.list) this.list.hasOwnProperty(t) && (e[t] = this.list[t]);
			return e;
		},
		query: function(e) {
			var t = {};
			for (var n in this.list) this.list.hasOwnProperty(n) && n.match(e) && (t[n] = this.list[n]);
			return t;
		},
		set: function(e, t) {
			if (this._frozen) return this;
			if (typeof e == "string") return this.setValue(e, t);
			for (var n in e) this.setValue(n, e[n]);
			return this;
		},
		inc: function(e, t) {
			if (this._frozen) return this;
			t === void 0 && (t = 1);
			var n = this.get(e);
			return n === void 0 && (n = 0), this.set(e, n + t), this;
		},
		toggle: function(e) {
			return this._frozen || this.set(e, !this.get(e)), this;
		},
		setValue: function(e, t) {
			if (this._frozen) return this;
			if (this.has(e)) this.values[e] = t;
			else {
				var n = this, i = this.list, a = this.events, o = this.parent;
				Object.defineProperty(this.values, e, {
					enumerable: !0,
					configurable: !0,
					get: function() {
						return i[e];
					},
					set: function(t) {
						if (!n._frozen) {
							var s = i[e];
							i[e] = t, a.emit(r.CHANGE_DATA, o, e, t, s), a.emit(r.CHANGE_DATA_KEY + e, o, t, s);
						}
					}
				}), i[e] = t, a.emit(r.SET_DATA, o, e, t);
			}
			return this;
		},
		each: function(e, t) {
			for (var n = [
				this.parent,
				null,
				void 0
			], r = 1; r < arguments.length; r++) n.push(arguments[r]);
			for (var i in this.list) n[1] = i, n[2] = this.list[i], e.apply(t, n);
			return this;
		},
		merge: function(e, t) {
			for (var n in t === void 0 && (t = !0), e) e.hasOwnProperty(n) && (t || !t && !this.has(n)) && this.setValue(n, e[n]);
			return this;
		},
		remove: function(e) {
			if (this._frozen) return this;
			if (Array.isArray(e)) for (var t = 0; t < e.length; t++) this.removeValue(e[t]);
			else return this.removeValue(e);
			return this;
		},
		removeValue: function(e) {
			if (this.has(e)) {
				var t = this.list[e];
				delete this.list[e], delete this.values[e], this.events.emit(r.REMOVE_DATA, this.parent, e, t);
			}
			return this;
		},
		pop: function(e) {
			var t = void 0;
			return !this._frozen && this.has(e) && (t = this.list[e], delete this.list[e], delete this.values[e], this.events.emit(r.REMOVE_DATA, this.parent, e, t)), t;
		},
		has: function(e) {
			return this.list.hasOwnProperty(e);
		},
		setFreeze: function(e) {
			return this._frozen = e, this;
		},
		reset: function() {
			for (var e in this.list) delete this.list[e], delete this.values[e];
			return this._frozen = !1, this;
		},
		destroy: function() {
			this.reset(), this.events.off(r.CHANGE_DATA), this.events.off(r.SET_DATA), this.events.off(r.REMOVE_DATA), this.parent = null;
		},
		freeze: {
			get: function() {
				return this._frozen;
			},
			set: function(e) {
				this._frozen = !!e;
			}
		},
		count: { get: function() {
			var e = 0;
			for (var t in this.list) this.list[t] !== void 0 && e++;
			return e;
		} }
	});
})), Tc = /* @__PURE__ */ e(((e, t) => {
	var n = c(), r = wc(), i = q(), a = J(), o = new n({
		Extends: r,
		initialize: function(e) {
			r.call(this, e, e.sys.events), this.scene = e, this.systems = e.sys, e.sys.events.once(a.BOOT, this.boot, this), e.sys.events.on(a.START, this.start, this);
		},
		boot: function() {
			this.events = this.systems.events, this.events.once(a.DESTROY, this.destroy, this);
		},
		start: function() {
			this.events.once(a.SHUTDOWN, this.shutdown, this);
		},
		shutdown: function() {
			this.systems.events.off(a.SHUTDOWN, this.shutdown, this);
		},
		destroy: function() {
			r.prototype.destroy.call(this), this.events.off(a.START, this.start, this), this.scene = null, this.systems = null;
		}
	});
	i.register("DataManagerPlugin", o, "data"), t.exports = o;
})), Ec = /* @__PURE__ */ e(((e, t) => {
	t.exports = {
		DataManager: wc(),
		DataManagerPlugin: Tc(),
		Events: Cc()
	};
})), Dc = /* @__PURE__ */ e(((e, t) => {
	t.exports = {
		BitmapMask: En(),
		GeometryMask: Dn()
	};
})), Oc = /* @__PURE__ */ e(((e, t) => {
	t.exports = function(e, t) {
		var n;
		if (t) typeof t == "string" ? n = document.getElementById(t) : typeof t == "object" && t.nodeType === 1 && (n = t);
		else if (e.parentElement || t === null) return e;
		return n ||= document.body, n.appendChild(e), e;
	};
})), kc = /* @__PURE__ */ e(((e, t) => {
	var n = lt();
	t.exports = function(e) {
		if (document.readyState === "complete" || document.readyState === "interactive") e();
		else {
			var t = function() {
				document.removeEventListener("deviceready", t, !0), document.removeEventListener("DOMContentLoaded", t, !0), window.removeEventListener("load", t, !0), e();
			};
			document.body ? n.cordova ? document.addEventListener("deviceready", t, !1) : (document.addEventListener("DOMContentLoaded", t, !0), window.addEventListener("load", t, !0)) : window.setTimeout(t, 20);
		}
	};
})), Ac = /* @__PURE__ */ e(((e, t) => {
	t.exports = function(e) {
		if (!e) return window.innerHeight;
		var t = Math.abs(window.orientation), n = {
			w: 0,
			h: 0
		}, r = document.createElement("div");
		return r.setAttribute("style", "position: fixed; height: 100vh; width: 0; top: 0"), document.documentElement.appendChild(r), n.w = t === 90 ? r.offsetHeight : window.innerWidth, n.h = t === 90 ? window.innerWidth : r.offsetHeight, document.documentElement.removeChild(r), r = null, Math.abs(window.orientation) === 90 ? n.w : n.h;
	};
})), jc = /* @__PURE__ */ e(((e, t) => {
	t.exports = {
		NO_CENTER: 0,
		CENTER_BOTH: 1,
		CENTER_HORIZONTALLY: 2,
		CENTER_VERTICALLY: 3
	};
})), Mc = /* @__PURE__ */ e(((e, t) => {
	t.exports = {
		LANDSCAPE: "landscape-primary",
		LANDSCAPE_SECONDARY: "landscape-secondary",
		PORTRAIT: "portrait-primary",
		PORTRAIT_SECONDARY: "portrait-secondary"
	};
})), Nc = /* @__PURE__ */ e(((e, t) => {
	t.exports = {
		NONE: 0,
		WIDTH_CONTROLS_HEIGHT: 1,
		HEIGHT_CONTROLS_WIDTH: 2,
		FIT: 3,
		ENVELOP: 4,
		RESIZE: 5,
		EXPAND: 6
	};
})), Pc = /* @__PURE__ */ e(((e, t) => {
	t.exports = {
		NO_ZOOM: 1,
		ZOOM_2X: 2,
		ZOOM_4X: 4,
		MAX_ZOOM: -1
	};
})), Fc = /* @__PURE__ */ e(((e, t) => {
	t.exports = {
		CENTER: jc(),
		ORIENTATION: Mc(),
		SCALE_MODE: Nc(),
		ZOOM: Pc()
	};
})), Ic = /* @__PURE__ */ e(((e, t) => {
	var n = Fc();
	t.exports = function(e, t) {
		var r = window.screen, i = r ? r.orientation || r.mozOrientation || r.msOrientation : !1;
		if (i && typeof i.type == "string") return i.type;
		if (typeof i == "string") return i;
		if (typeof window.orientation == "number") return window.orientation === 0 || window.orientation === 180 ? n.ORIENTATION.PORTRAIT : n.ORIENTATION.LANDSCAPE;
		if (window.matchMedia) {
			if (window.matchMedia("(orientation: portrait)").matches) return n.ORIENTATION.PORTRAIT;
			if (window.matchMedia("(orientation: landscape)").matches) return n.ORIENTATION.LANDSCAPE;
		} else return t > e ? n.ORIENTATION.PORTRAIT : n.ORIENTATION.LANDSCAPE;
	};
})), Lc = /* @__PURE__ */ e(((e, t) => {
	t.exports = function(e) {
		var t;
		return e !== "" && (typeof e == "string" ? t = document.getElementById(e) : e && e.nodeType === 1 && (t = e)), t ||= document.body, t;
	};
})), Rc = /* @__PURE__ */ e(((e, t) => {
	t.exports = function(e) {
		var t = "";
		try {
			window.DOMParser ? t = new DOMParser().parseFromString(e, "text/xml") : (t = new ActiveXObject("Microsoft.XMLDOM"), t.loadXML(e));
		} catch {
			t = null;
		}
		return !t || !t.documentElement || t.getElementsByTagName("parsererror").length ? null : t;
	};
})), zc = /* @__PURE__ */ e(((e, t) => {
	t.exports = function(e) {
		e.parentNode && e.parentNode.removeChild(e);
	};
})), Bc = /* @__PURE__ */ e(((e, t) => {
	t.exports = {
		AddToDOM: Oc(),
		DOMContentLoaded: kc(),
		GetInnerHeight: Ac(),
		GetScreenOrientation: Ic(),
		GetTarget: Lc(),
		ParseXML: Rc(),
		RemoveFromDOM: zc(),
		RequestAnimationFrame: mc()
	};
})), Vc = /* @__PURE__ */ e(((e, t) => {
	var n = c(), r = D(), i = q(), a = new n({
		Extends: r,
		initialize: function() {
			r.call(this);
		},
		shutdown: function() {
			this.removeAllListeners();
		},
		destroy: function() {
			this.removeAllListeners();
		}
	});
	i.register("EventEmitter", a, "events"), t.exports = a;
})), Hc = /* @__PURE__ */ e(((e, t) => {
	t.exports = { EventEmitter: Vc() };
})), Uc = /* @__PURE__ */ e(((e, t) => {
	var n = Oc();
	t.exports = function(e) {
		var t = e.config;
		if (t.parent && t.domCreateContainer) {
			var r = document.createElement("div");
			r.style.cssText = [
				"display: block;",
				"width: " + e.scale.width + "px;",
				"height: " + e.scale.height + "px;",
				"padding: 0; margin: 0;",
				"position: absolute;",
				"overflow: hidden;",
				"pointer-events: " + t.domPointerEvents + ";",
				"transform: scale(1);",
				"transform-origin: left top;"
			].join(" "), e.domContainer = r, n(r, t.parent);
		}
	};
})), Wc = /* @__PURE__ */ e(((e, t) => {
	t.exports = {
		MOUSE_DOWN: 0,
		MOUSE_MOVE: 1,
		MOUSE_UP: 2,
		TOUCH_START: 3,
		TOUCH_MOVE: 4,
		TOUCH_END: 5,
		POINTER_LOCK_CHANGE: 6,
		TOUCH_CANCEL: 7,
		MOUSE_WHEEL: 8
	};
})), Gc = /* @__PURE__ */ e(((e, t) => {
	t.exports = "boot";
})), Kc = /* @__PURE__ */ e(((e, t) => {
	t.exports = "destroy";
})), qc = /* @__PURE__ */ e(((e, t) => {
	t.exports = "dragend";
})), Jc = /* @__PURE__ */ e(((e, t) => {
	t.exports = "dragenter";
})), Yc = /* @__PURE__ */ e(((e, t) => {
	t.exports = "drag";
})), Xc = /* @__PURE__ */ e(((e, t) => {
	t.exports = "dragleave";
})), Zc = /* @__PURE__ */ e(((e, t) => {
	t.exports = "dragover";
})), Qc = /* @__PURE__ */ e(((e, t) => {
	t.exports = "dragstart";
})), $c = /* @__PURE__ */ e(((e, t) => {
	t.exports = "drop";
})), el = /* @__PURE__ */ e(((e, t) => {
	t.exports = "gameout";
})), tl = /* @__PURE__ */ e(((e, t) => {
	t.exports = "gameover";
})), nl = /* @__PURE__ */ e(((e, t) => {
	t.exports = "gameobjectdown";
})), rl = /* @__PURE__ */ e(((e, t) => {
	t.exports = "dragend";
})), il = /* @__PURE__ */ e(((e, t) => {
	t.exports = "dragenter";
})), al = /* @__PURE__ */ e(((e, t) => {
	t.exports = "drag";
})), ol = /* @__PURE__ */ e(((e, t) => {
	t.exports = "dragleave";
})), sl = /* @__PURE__ */ e(((e, t) => {
	t.exports = "dragover";
})), cl = /* @__PURE__ */ e(((e, t) => {
	t.exports = "dragstart";
})), ll = /* @__PURE__ */ e(((e, t) => {
	t.exports = "drop";
})), ul = /* @__PURE__ */ e(((e, t) => {
	t.exports = "gameobjectmove";
})), dl = /* @__PURE__ */ e(((e, t) => {
	t.exports = "gameobjectout";
})), fl = /* @__PURE__ */ e(((e, t) => {
	t.exports = "gameobjectover";
})), pl = /* @__PURE__ */ e(((e, t) => {
	t.exports = "pointerdown";
})), ml = /* @__PURE__ */ e(((e, t) => {
	t.exports = "pointermove";
})), hl = /* @__PURE__ */ e(((e, t) => {
	t.exports = "pointerout";
})), gl = /* @__PURE__ */ e(((e, t) => {
	t.exports = "pointerover";
})), _l = /* @__PURE__ */ e(((e, t) => {
	t.exports = "pointerup";
})), vl = /* @__PURE__ */ e(((e, t) => {
	t.exports = "wheel";
})), yl = /* @__PURE__ */ e(((e, t) => {
	t.exports = "gameobjectup";
})), bl = /* @__PURE__ */ e(((e, t) => {
	t.exports = "gameobjectwheel";
})), xl = /* @__PURE__ */ e(((e, t) => {
	t.exports = "boot";
})), Sl = /* @__PURE__ */ e(((e, t) => {
	t.exports = "process";
})), Cl = /* @__PURE__ */ e(((e, t) => {
	t.exports = "update";
})), wl = /* @__PURE__ */ e(((e, t) => {
	t.exports = "pointerdown";
})), Tl = /* @__PURE__ */ e(((e, t) => {
	t.exports = "pointerdownoutside";
})), El = /* @__PURE__ */ e(((e, t) => {
	t.exports = "pointermove";
})), Dl = /* @__PURE__ */ e(((e, t) => {
	t.exports = "pointerout";
})), Ol = /* @__PURE__ */ e(((e, t) => {
	t.exports = "pointerover";
})), kl = /* @__PURE__ */ e(((e, t) => {
	t.exports = "pointerup";
})), Al = /* @__PURE__ */ e(((e, t) => {
	t.exports = "pointerupoutside";
})), jl = /* @__PURE__ */ e(((e, t) => {
	t.exports = "wheel";
})), Ml = /* @__PURE__ */ e(((e, t) => {
	t.exports = "pointerlockchange";
})), Nl = /* @__PURE__ */ e(((e, t) => {
	t.exports = "preupdate";
})), Pl = /* @__PURE__ */ e(((e, t) => {
	t.exports = "shutdown";
})), Fl = /* @__PURE__ */ e(((e, t) => {
	t.exports = "start";
})), Il = /* @__PURE__ */ e(((e, t) => {
	t.exports = "update";
})), Ll = /* @__PURE__ */ e(((e, t) => {
	t.exports = {
		BOOT: Gc(),
		DESTROY: Kc(),
		DRAG_END: qc(),
		DRAG_ENTER: Jc(),
		DRAG: Yc(),
		DRAG_LEAVE: Xc(),
		DRAG_OVER: Zc(),
		DRAG_START: Qc(),
		DROP: $c(),
		GAME_OUT: el(),
		GAME_OVER: tl(),
		GAMEOBJECT_DOWN: nl(),
		GAMEOBJECT_DRAG_END: rl(),
		GAMEOBJECT_DRAG_ENTER: il(),
		GAMEOBJECT_DRAG: al(),
		GAMEOBJECT_DRAG_LEAVE: ol(),
		GAMEOBJECT_DRAG_OVER: sl(),
		GAMEOBJECT_DRAG_START: cl(),
		GAMEOBJECT_DROP: ll(),
		GAMEOBJECT_MOVE: ul(),
		GAMEOBJECT_OUT: dl(),
		GAMEOBJECT_OVER: fl(),
		GAMEOBJECT_POINTER_DOWN: pl(),
		GAMEOBJECT_POINTER_MOVE: ml(),
		GAMEOBJECT_POINTER_OUT: hl(),
		GAMEOBJECT_POINTER_OVER: gl(),
		GAMEOBJECT_POINTER_UP: _l(),
		GAMEOBJECT_POINTER_WHEEL: vl(),
		GAMEOBJECT_UP: yl(),
		GAMEOBJECT_WHEEL: bl(),
		MANAGER_BOOT: xl(),
		MANAGER_PROCESS: Sl(),
		MANAGER_UPDATE: Cl(),
		POINTER_DOWN: wl(),
		POINTER_DOWN_OUTSIDE: Tl(),
		POINTER_MOVE: El(),
		POINTER_OUT: Dl(),
		POINTER_OVER: Ol(),
		POINTER_UP: kl(),
		POINTER_UP_OUTSIDE: Al(),
		POINTER_WHEEL: jl(),
		POINTERLOCK_CHANGE: Ml(),
		PRE_UPDATE: Nl(),
		SHUTDOWN: Pl(),
		START: Fl(),
		UPDATE: Il()
	};
})), Rl = /* @__PURE__ */ e(((e, t) => {
	t.exports = {
		BACKSPACE: 8,
		TAB: 9,
		ENTER: 13,
		SHIFT: 16,
		CTRL: 17,
		ALT: 18,
		PAUSE: 19,
		CAPS_LOCK: 20,
		ESC: 27,
		SPACE: 32,
		PAGE_UP: 33,
		PAGE_DOWN: 34,
		END: 35,
		HOME: 36,
		LEFT: 37,
		UP: 38,
		RIGHT: 39,
		DOWN: 40,
		PRINT_SCREEN: 42,
		INSERT: 45,
		DELETE: 46,
		ZERO: 48,
		ONE: 49,
		TWO: 50,
		THREE: 51,
		FOUR: 52,
		FIVE: 53,
		SIX: 54,
		SEVEN: 55,
		EIGHT: 56,
		NINE: 57,
		NUMPAD_ZERO: 96,
		NUMPAD_ONE: 97,
		NUMPAD_TWO: 98,
		NUMPAD_THREE: 99,
		NUMPAD_FOUR: 100,
		NUMPAD_FIVE: 101,
		NUMPAD_SIX: 102,
		NUMPAD_SEVEN: 103,
		NUMPAD_EIGHT: 104,
		NUMPAD_NINE: 105,
		NUMPAD_ADD: 107,
		NUMPAD_SUBTRACT: 109,
		A: 65,
		B: 66,
		C: 67,
		D: 68,
		E: 69,
		F: 70,
		G: 71,
		H: 72,
		I: 73,
		J: 74,
		K: 75,
		L: 76,
		M: 77,
		N: 78,
		O: 79,
		P: 80,
		Q: 81,
		R: 82,
		S: 83,
		T: 84,
		U: 85,
		V: 86,
		W: 87,
		X: 88,
		Y: 89,
		Z: 90,
		F1: 112,
		F2: 113,
		F3: 114,
		F4: 115,
		F5: 116,
		F6: 117,
		F7: 118,
		F8: 119,
		F9: 120,
		F10: 121,
		F11: 122,
		F12: 123,
		SEMICOLON: 186,
		PLUS: 187,
		COMMA: 188,
		MINUS: 189,
		PERIOD: 190,
		FORWARD_SLASH: 191,
		BACK_SLASH: 220,
		QUOTES: 222,
		BACKTICK: 192,
		OPEN_BRACKET: 219,
		CLOSED_BRACKET: 221,
		SEMICOLON_FIREFOX: 59,
		COLON: 58,
		COMMA_FIREFOX_WINDOWS: 60,
		COMMA_FIREFOX: 62,
		BRACKET_RIGHT_FIREFOX: 174,
		BRACKET_LEFT_FIREFOX: 175
	};
})), zl = /* @__PURE__ */ e(((e, t) => {
	var n = nt(), r = c(), i = B(), a = Ll(), o = Rl(), s = X();
	t.exports = new r({
		initialize: function(e) {
			this.manager = e, this.queue = [], this.preventDefault = !0, this.captures = [], this.enabled = !1, this.target, this.onKeyDown = s, this.onKeyUp = s, e.events.once(a.MANAGER_BOOT, this.boot, this);
		},
		boot: function() {
			var e = this.manager.config;
			this.enabled = e.inputKeyboard, this.target = e.inputKeyboardEventTarget, this.addCapture(e.inputKeyboardCapture), !this.target && window && (this.target = window), this.enabled && this.target && this.startListeners(), this.manager.game.events.on(i.POST_STEP, this.postUpdate, this);
		},
		startListeners: function() {
			var e = this;
			this.onKeyDown = function(t) {
				if (!t.defaultPrevented && e.enabled && e.manager) {
					e.queue.push(t), e.manager.events.emit(a.MANAGER_PROCESS);
					var n = t.altKey || t.ctrlKey || t.shiftKey || t.metaKey;
					e.preventDefault && !n && e.captures.indexOf(t.keyCode) > -1 && t.preventDefault();
				}
			}, this.onKeyUp = function(t) {
				if (!t.defaultPrevented && e.enabled && e.manager) {
					e.queue.push(t), e.manager.events.emit(a.MANAGER_PROCESS);
					var n = t.altKey || t.ctrlKey || t.shiftKey || t.metaKey;
					e.preventDefault && !n && e.captures.indexOf(t.keyCode) > -1 && t.preventDefault();
				}
			};
			var t = this.target;
			t && (t.addEventListener("keydown", this.onKeyDown, !1), t.addEventListener("keyup", this.onKeyUp, !1), this.enabled = !0);
		},
		stopListeners: function() {
			var e = this.target;
			e.removeEventListener("keydown", this.onKeyDown, !1), e.removeEventListener("keyup", this.onKeyUp, !1), this.enabled = !1;
		},
		postUpdate: function() {
			this.queue = [];
		},
		addCapture: function(e) {
			typeof e == "string" && (e = e.split(",")), Array.isArray(e) || (e = [e]);
			for (var t = this.captures, n = 0; n < e.length; n++) {
				var r = e[n];
				typeof r == "string" && (r = o[r.trim().toUpperCase()]), t.indexOf(r) === -1 && t.push(r);
			}
			this.preventDefault = t.length > 0;
		},
		removeCapture: function(e) {
			typeof e == "string" && (e = e.split(",")), Array.isArray(e) || (e = [e]);
			for (var t = this.captures, r = 0; r < e.length; r++) {
				var i = e[r];
				typeof i == "string" && (i = o[i.toUpperCase()]), n(t, i);
			}
			this.preventDefault = t.length > 0;
		},
		clearCaptures: function() {
			this.captures = [], this.preventDefault = !1;
		},
		destroy: function() {
			this.stopListeners(), this.clearCaptures(), this.queue = [], this.manager.game.events.off(i.POST_RENDER, this.postUpdate, this), this.target = null, this.enabled = !1, this.manager = null;
		}
	});
})), Bl = /* @__PURE__ */ e(((e, t) => {
	var n = c(), r = pt(), i = Ll(), a = X();
	t.exports = new n({
		initialize: function(e) {
			this.manager = e, this.preventDefaultDown = !0, this.preventDefaultUp = !0, this.preventDefaultMove = !0, this.preventDefaultWheel = !1, this.enabled = !1, this.target, this.locked = !1, this.onMouseMove = a, this.onMouseDown = a, this.onMouseUp = a, this.onMouseDownWindow = a, this.onMouseUpWindow = a, this.onMouseOver = a, this.onMouseOut = a, this.onMouseWheel = a, this.pointerLockChange = a, this.isTop = !0, e.events.once(i.MANAGER_BOOT, this.boot, this);
		},
		boot: function() {
			var e = this.manager.config;
			this.enabled = e.inputMouse, this.target = e.inputMouseEventTarget, this.passive = e.inputMousePassive, this.preventDefaultDown = e.inputMousePreventDefaultDown, this.preventDefaultUp = e.inputMousePreventDefaultUp, this.preventDefaultMove = e.inputMousePreventDefaultMove, this.preventDefaultWheel = e.inputMousePreventDefaultWheel, this.target ? typeof this.target == "string" && (this.target = document.getElementById(this.target)) : this.target = this.manager.game.canvas, e.disableContextMenu && this.disableContextMenu(), this.enabled && this.target && this.startListeners();
		},
		disableContextMenu: function() {
			return this.target.addEventListener("contextmenu", function(e) {
				return e.preventDefault(), !1;
			}), this;
		},
		requestPointerLock: function() {
			if (r.pointerLock) {
				var e = this.target;
				e.requestPointerLock = e.requestPointerLock || e.mozRequestPointerLock || e.webkitRequestPointerLock, e.requestPointerLock();
			}
		},
		releasePointerLock: function() {
			r.pointerLock && (document.exitPointerLock = document.exitPointerLock || document.mozExitPointerLock || document.webkitExitPointerLock, document.exitPointerLock());
		},
		startListeners: function() {
			var e = this.target;
			if (e) {
				var t = this, n = this.manager, i = n.canvas, a = window && window.focus && n.game.config.autoFocus;
				this.onMouseMove = function(e) {
					!e.defaultPrevented && t.enabled && n && n.enabled && (n.onMouseMove(e), t.preventDefaultMove && e.preventDefault());
				}, this.onMouseDown = function(e) {
					a && window.focus(), !e.defaultPrevented && t.enabled && n && n.enabled && (n.onMouseDown(e), t.preventDefaultDown && e.target === i && e.preventDefault());
				}, this.onMouseDownWindow = function(e) {
					e.sourceCapabilities && e.sourceCapabilities.firesTouchEvents || !e.defaultPrevented && t.enabled && n && n.enabled && e.target !== i && n.onMouseDown(e);
				}, this.onMouseUp = function(e) {
					!e.defaultPrevented && t.enabled && n && n.enabled && (n.onMouseUp(e), t.preventDefaultUp && e.target === i && e.preventDefault());
				}, this.onMouseUpWindow = function(e) {
					e.sourceCapabilities && e.sourceCapabilities.firesTouchEvents || !e.defaultPrevented && t.enabled && n && n.enabled && e.target !== i && n.onMouseUp(e);
				}, this.onMouseOver = function(e) {
					!e.defaultPrevented && t.enabled && n && n.enabled && n.setCanvasOver(e);
				}, this.onMouseOut = function(e) {
					!e.defaultPrevented && t.enabled && n && n.enabled && n.setCanvasOut(e);
				}, this.onMouseWheel = function(e) {
					!e.defaultPrevented && t.enabled && n && n.enabled && n.onMouseWheel(e), t.preventDefaultWheel && e.target === i && e.preventDefault();
				};
				var o = { passive: !0 };
				if (e.addEventListener("mousemove", this.onMouseMove), e.addEventListener("mousedown", this.onMouseDown), e.addEventListener("mouseup", this.onMouseUp), e.addEventListener("mouseover", this.onMouseOver, o), e.addEventListener("mouseout", this.onMouseOut, o), this.preventDefaultWheel ? e.addEventListener("wheel", this.onMouseWheel, { passive: !1 }) : e.addEventListener("wheel", this.onMouseWheel, o), window && n.game.config.inputWindowEvents) try {
					window.top.addEventListener("mousedown", this.onMouseDownWindow, o), window.top.addEventListener("mouseup", this.onMouseUpWindow, o);
				} catch {
					window.addEventListener("mousedown", this.onMouseDownWindow, o), window.addEventListener("mouseup", this.onMouseUpWindow, o), this.isTop = !1;
				}
				r.pointerLock && (this.pointerLockChange = function(e) {
					var r = t.target;
					t.locked = document.pointerLockElement === r || document.mozPointerLockElement === r || document.webkitPointerLockElement === r, n.onPointerLockChange(e);
				}, document.addEventListener("pointerlockchange", this.pointerLockChange, !0), document.addEventListener("mozpointerlockchange", this.pointerLockChange, !0), document.addEventListener("webkitpointerlockchange", this.pointerLockChange, !0)), this.enabled = !0;
			}
		},
		stopListeners: function() {
			var e = this.target;
			e.removeEventListener("mousemove", this.onMouseMove), e.removeEventListener("mousedown", this.onMouseDown), e.removeEventListener("mouseup", this.onMouseUp), e.removeEventListener("mouseover", this.onMouseOver), e.removeEventListener("mouseout", this.onMouseOut), window && (e = this.isTop ? window.top : window, e.removeEventListener("mousedown", this.onMouseDownWindow), e.removeEventListener("mouseup", this.onMouseUpWindow)), r.pointerLock && (document.removeEventListener("pointerlockchange", this.pointerLockChange, !0), document.removeEventListener("mozpointerlockchange", this.pointerLockChange, !0), document.removeEventListener("webkitpointerlockchange", this.pointerLockChange, !0));
		},
		destroy: function() {
			this.stopListeners(), this.target = null, this.enabled = !1, this.manager = null;
		}
	});
})), Vl = /* @__PURE__ */ e(((e, t) => {
	var n = Bi(), r = c(), i = na(), a = Zt(), o = Ta(), s = K(), l = lt();
	t.exports = new r({
		initialize: function(e, t) {
			this.manager = e, this.id = t, this.event, this.downElement, this.upElement, this.camera = null, this.button = 0, this.buttons = 0, this.position = new s(), this.prevPosition = new s(), this.midPoint = new s(-1, -1), this.velocity = new s(), this.angle = 0, this.distance = 0, this.smoothFactor = 0, this.motionFactor = .2, this.worldX = 0, this.worldY = 0, this.moveTime = 0, this.downX = 0, this.downY = 0, this.downTime = 0, this.upX = 0, this.upY = 0, this.upTime = 0, this.primaryDown = !1, this.isDown = !1, this.wasTouch = !1, this.wasCanceled = !1, this.movementX = 0, this.movementY = 0, this.identifier = 0, this.pointerId = null, this.active = t === 0, this.locked = !1, this.deltaX = 0, this.deltaY = 0, this.deltaZ = 0;
		},
		updateWorldPoint: function(e) {
			var t = e.getWorldPoint(this.x, this.y);
			return this.worldX = t.x, this.worldY = t.y, this;
		},
		positionToCamera: function(e, t) {
			return e.getWorldPoint(this.x, this.y, t);
		},
		updateMotion: function() {
			var e = this.position.x, t = this.position.y, r = this.midPoint.x, i = this.midPoint.y;
			if (e !== r || t !== i) {
				var s = o(this.motionFactor, r, e), c = o(this.motionFactor, i, t);
				a(s, e, .1) && (s = e), a(c, t, .1) && (c = t), this.midPoint.set(s, c);
				var l = e - s, u = t - c;
				this.velocity.set(l, u), this.angle = n(s, c, e, t), this.distance = Math.sqrt(l * l + u * u);
			}
		},
		up: function(e) {
			"buttons" in e && (this.buttons = e.buttons), this.event = e, this.button = e.button, this.upElement = e.target, this.manager.transformPointer(this, e.pageX, e.pageY, !1), e.button === 0 && (this.primaryDown = !1, this.upX = this.x, this.upY = this.y), this.buttons === 0 && (this.isDown = !1, this.upTime = e.timeStamp, this.wasTouch = !1);
		},
		down: function(e) {
			"buttons" in e && (this.buttons = e.buttons), this.event = e, this.button = e.button, this.downElement = e.target, this.manager.transformPointer(this, e.pageX, e.pageY, !1), e.button === 0 && (this.primaryDown = !0, this.downX = this.x, this.downY = this.y), l.macOS && e.ctrlKey && (this.buttons = 2, this.primaryDown = !1), this.isDown || (this.isDown = !0, this.downTime = e.timeStamp), this.wasTouch = !1;
		},
		move: function(e) {
			"buttons" in e && (this.buttons = e.buttons), this.event = e, this.manager.transformPointer(this, e.pageX, e.pageY, !0), this.locked && (this.movementX = e.movementX || e.mozMovementX || e.webkitMovementX || 0, this.movementY = e.movementY || e.mozMovementY || e.webkitMovementY || 0), this.moveTime = e.timeStamp, this.wasTouch = !1;
		},
		wheel: function(e) {
			"buttons" in e && (this.buttons = e.buttons), this.event = e, this.manager.transformPointer(this, e.pageX, e.pageY, !1), this.deltaX = e.deltaX, this.deltaY = e.deltaY, this.deltaZ = e.deltaZ, this.wasTouch = !1;
		},
		touchstart: function(e, t) {
			e.pointerId && (this.pointerId = e.pointerId), this.identifier = e.identifier, this.target = e.target, this.active = !0, this.buttons = 1, this.event = t, this.downElement = e.target, this.manager.transformPointer(this, e.pageX, e.pageY, !1), this.primaryDown = !0, this.downX = this.x, this.downY = this.y, this.downTime = t.timeStamp, this.isDown = !0, this.wasTouch = !0, this.wasCanceled = !1, this.updateMotion();
		},
		touchmove: function(e, t) {
			this.event = t, this.manager.transformPointer(this, e.pageX, e.pageY, !0), this.moveTime = t.timeStamp, this.wasTouch = !0, this.updateMotion();
		},
		touchend: function(e, t) {
			this.buttons = 0, this.event = t, this.upElement = e.target, this.manager.transformPointer(this, e.pageX, e.pageY, !1), this.primaryDown = !1, this.upX = this.x, this.upY = this.y, this.upTime = t.timeStamp, this.isDown = !1, this.wasTouch = !0, this.wasCanceled = !1, this.active = !1, this.updateMotion();
		},
		touchcancel: function(e, t) {
			this.buttons = 0, this.event = t, this.upElement = e.target, this.manager.transformPointer(this, e.pageX, e.pageY, !1), this.primaryDown = !1, this.upX = this.x, this.upY = this.y, this.upTime = t.timeStamp, this.isDown = !1, this.wasTouch = !0, this.wasCanceled = !0, this.active = !1;
		},
		noButtonDown: function() {
			return this.buttons === 0;
		},
		leftButtonDown: function() {
			return !!(this.buttons & 1);
		},
		rightButtonDown: function() {
			return !!(this.buttons & 2);
		},
		middleButtonDown: function() {
			return !!(this.buttons & 4);
		},
		backButtonDown: function() {
			return !!(this.buttons & 8);
		},
		forwardButtonDown: function() {
			return !!(this.buttons & 16);
		},
		leftButtonReleased: function() {
			return this.buttons === 0 ? this.button === 0 && !this.isDown : this.button === 0;
		},
		rightButtonReleased: function() {
			return this.buttons === 0 ? this.button === 2 && !this.isDown : this.button === 2;
		},
		middleButtonReleased: function() {
			return this.buttons === 0 ? this.button === 1 && !this.isDown : this.button === 1;
		},
		backButtonReleased: function() {
			return this.buttons === 0 ? this.button === 3 && !this.isDown : this.button === 3;
		},
		forwardButtonReleased: function() {
			return this.buttons === 0 ? this.button === 4 && !this.isDown : this.button === 4;
		},
		getDistance: function() {
			return this.isDown ? i(this.downX, this.downY, this.x, this.y) : i(this.downX, this.downY, this.upX, this.upY);
		},
		getDistanceX: function() {
			return this.isDown ? Math.abs(this.downX - this.x) : Math.abs(this.downX - this.upX);
		},
		getDistanceY: function() {
			return this.isDown ? Math.abs(this.downY - this.y) : Math.abs(this.downY - this.upY);
		},
		getDuration: function() {
			return this.isDown ? this.manager.time - this.downTime : this.upTime - this.downTime;
		},
		getAngle: function() {
			return this.isDown ? n(this.downX, this.downY, this.x, this.y) : n(this.downX, this.downY, this.upX, this.upY);
		},
		getInterpolatedPosition: function(e, t) {
			e === void 0 && (e = 10), t === void 0 && (t = []);
			for (var n = this.prevPosition.x, r = this.prevPosition.y, i = this.position.x, a = this.position.y, s = 0; s < e; s++) {
				var c = 1 / e * s;
				t[s] = {
					x: o(c, n, i),
					y: o(c, r, a)
				};
			}
			return t;
		},
		reset: function() {
			this.event = null, this.downElement = null, this.upElement = null, this.button = 0, this.buttons = 0, this.position.set(0, 0), this.prevPosition.set(0, 0), this.midPoint.set(-1, -1), this.velocity.set(0, 0), this.angle = 0, this.distance = 0, this.worldX = 0, this.worldY = 0, this.downX = 0, this.downY = 0, this.upX = 0, this.upY = 0, this.moveTime = 0, this.upTime = 0, this.downTime = 0, this.primaryDown = !1, this.isDown = !1, this.wasTouch = !1, this.wasCanceled = !1, this.movementX = 0, this.movementY = 0, this.identifier = 0, this.pointerId = null, this.deltaX = 0, this.deltaY = 0, this.deltaZ = 0, this.active = this.id === 0;
		},
		destroy: function() {
			this.camera = null, this.manager = null, this.position = null;
		},
		x: {
			get: function() {
				return this.position.x;
			},
			set: function(e) {
				this.position.x = e;
			}
		},
		y: {
			get: function() {
				return this.position.y;
			},
			set: function(e) {
				this.position.y = e;
			}
		},
		time: { get: function() {
			return this.event ? this.event.timeStamp : 0;
		} }
	});
})), Hl = /* @__PURE__ */ e(((e, t) => {
	var n = c(), r = Ll(), i = X();
	t.exports = new n({
		initialize: function(e) {
			this.manager = e, this.capture = !0, this.enabled = !1, this.target, this.onTouchStart = i, this.onTouchStartWindow = i, this.onTouchMove = i, this.onTouchEnd = i, this.onTouchEndWindow = i, this.onTouchCancel = i, this.onTouchCancelWindow = i, this.isTop = !0, e.events.once(r.MANAGER_BOOT, this.boot, this);
		},
		boot: function() {
			var e = this.manager.config;
			this.enabled = e.inputTouch, this.target = e.inputTouchEventTarget, this.capture = e.inputTouchCapture, this.target ? typeof this.target == "string" && (this.target = document.getElementById(this.target)) : this.target = this.manager.game.canvas, e.disableContextMenu && this.disableContextMenu(), this.enabled && this.target && this.startListeners();
		},
		disableContextMenu: function() {
			return this.target.addEventListener("contextmenu", function(e) {
				return e.preventDefault(), !1;
			}), this;
		},
		startListeners: function() {
			var e = this.target;
			if (e) {
				var t = this, n = this.manager, r = n.canvas, i = window && window.focus && n.game.config.autoFocus;
				this.onTouchMove = function(e) {
					!e.defaultPrevented && t.enabled && n && n.enabled && (n.onTouchMove(e), t.capture && e.cancelable && e.preventDefault());
				}, this.onTouchStart = function(e) {
					i && window.focus(), !e.defaultPrevented && t.enabled && n && n.enabled && (n.onTouchStart(e), t.capture && e.cancelable && e.target === r && e.preventDefault());
				}, this.onTouchStartWindow = function(e) {
					!e.defaultPrevented && t.enabled && n && n.enabled && e.target !== r && n.onTouchStart(e);
				}, this.onTouchEnd = function(e) {
					!e.defaultPrevented && t.enabled && n && n.enabled && (n.onTouchEnd(e), t.capture && e.cancelable && e.target === r && e.preventDefault());
				}, this.onTouchEndWindow = function(e) {
					!e.defaultPrevented && t.enabled && n && n.enabled && e.target !== r && n.onTouchEnd(e);
				}, this.onTouchCancel = function(e) {
					!e.defaultPrevented && t.enabled && n && n.enabled && (n.onTouchCancel(e), t.capture && e.preventDefault());
				}, this.onTouchCancelWindow = function(e) {
					!e.defaultPrevented && t.enabled && n && n.enabled && n.onTouchCancel(e);
				};
				var a = this.capture, o = { passive: !0 }, s = { passive: !1 };
				if (e.addEventListener("touchstart", this.onTouchStart, a ? s : o), e.addEventListener("touchmove", this.onTouchMove, a ? s : o), e.addEventListener("touchend", this.onTouchEnd, a ? s : o), e.addEventListener("touchcancel", this.onTouchCancel, a ? s : o), window && n.game.config.inputWindowEvents) try {
					window.top.addEventListener("touchstart", this.onTouchStartWindow, s), window.top.addEventListener("touchend", this.onTouchEndWindow, s), window.top.addEventListener("touchcancel", this.onTouchCancelWindow, s);
				} catch {
					window.addEventListener("touchstart", this.onTouchStartWindow, s), window.addEventListener("touchend", this.onTouchEndWindow, s), window.addEventListener("touchcancel", this.onTouchCancelWindow, s), this.isTop = !1;
				}
				this.enabled = !0;
			}
		},
		stopListeners: function() {
			var e = this.target;
			e.removeEventListener("touchstart", this.onTouchStart), e.removeEventListener("touchmove", this.onTouchMove), e.removeEventListener("touchend", this.onTouchEnd), e.removeEventListener("touchcancel", this.onTouchCancel), window && (e = this.isTop ? window.top : window, e.removeEventListener("touchstart", this.onTouchStartWindow), e.removeEventListener("touchend", this.onTouchEndWindow), e.removeEventListener("touchcancel", this.onTouchCancelWindow));
		},
		destroy: function() {
			this.stopListeners(), this.target = null, this.enabled = !1, this.manager = null;
		}
	});
})), Ul = /* @__PURE__ */ e(((e, t) => {
	var n = c(), r = Wc(), i = D(), a = Ll(), o = B(), s = zl(), l = Bl(), u = Vl(), d = Hl(), f = Wn(), p = Gn();
	t.exports = new n({
		initialize: function(e, t) {
			this.game = e, this.scaleManager, this.canvas, this.config = t, this.enabled = !0, this.events = new i(), this.isOver = !0, this.defaultCursor = "", this.keyboard = t.inputKeyboard ? new s(this) : null, this.mouse = t.inputMouse ? new l(this) : null, this.touch = t.inputTouch ? new d(this) : null, this.pointers = [], this.pointersTotal = t.inputActivePointers;
			for (var n = 0; n <= this.pointersTotal; n++) {
				var r = new u(this, n);
				r.smoothFactor = t.inputSmoothFactor, this.pointers.push(r);
			}
			this.mousePointer = t.inputMouse ? this.pointers[0] : null, this.activePointer = this.pointers[0], this.globalTopOnly = !0, this.time = 0, this._tempPoint = {
				x: 0,
				y: 0
			}, this._tempHitTest = [], this._tempMatrix = new f(), this._tempMatrix2 = new f(), this._tempSkip = !1, this.mousePointerContainer = [this.mousePointer], e.events.once(o.BOOT, this.boot, this);
		},
		boot: function() {
			var e = this.game, t = e.events;
			this.canvas = e.canvas, this.scaleManager = e.scale, this.events.emit(a.MANAGER_BOOT), t.on(o.PRE_RENDER, this.preRender, this), t.once(o.DESTROY, this.destroy, this);
		},
		setCanvasOver: function(e) {
			this.isOver = !0, this.events.emit(a.GAME_OVER, e);
		},
		setCanvasOut: function(e) {
			this.isOver = !1, this.events.emit(a.GAME_OUT, e);
		},
		preRender: function() {
			var e = this.game.loop.now, t = this.game.loop.delta, n = this.game.scene.getScenes(!0, !0);
			this.time = e, this.events.emit(a.MANAGER_UPDATE);
			for (var r = 0; r < n.length; r++) {
				var i = n[r];
				if (i.sys.input && i.sys.input.updatePoll(e, t) && this.globalTopOnly) return;
			}
		},
		setDefaultCursor: function(e) {
			this.defaultCursor = e, this.canvas.style.cursor !== e && (this.canvas.style.cursor = e);
		},
		setCursor: function(e) {
			e.cursor && (this.canvas.style.cursor = e.cursor);
		},
		resetCursor: function(e, t) {
			(t || e && e.cursor) && this.canvas && (this.canvas.style.cursor = this.defaultCursor);
		},
		addPointer: function(e) {
			e === void 0 && (e = 1);
			var t = [];
			this.pointersTotal + e > 10 && (e = 10 - this.pointersTotal);
			for (var n = 0; n < e; n++) {
				var r = this.pointers.length, i = new u(this, r);
				i.smoothFactor = this.config.inputSmoothFactor, this.pointers.push(i), this.pointersTotal++, t.push(i);
			}
			return t;
		},
		updateInputPlugins: function(e, t) {
			var n = this.game.scene.getScenes(!1, !0);
			this._tempSkip = !1;
			for (var r = 0; r < n.length; r++) {
				var i = n[r];
				if (i.sys.input && (i.sys.input.update(e, t) && this.globalTopOnly || this._tempSkip)) return;
			}
		},
		onTouchStart: function(e) {
			for (var t = this.pointers, n = [], i = 0; i < e.changedTouches.length; i++) for (var a = e.changedTouches[i], o = 1; o < t.length; o++) {
				var s = t[o];
				if (!s.active) {
					s.touchstart(a, e), this.activePointer = s, n.push(s);
					break;
				}
			}
			this.updateInputPlugins(r.TOUCH_START, n);
		},
		onTouchMove: function(e) {
			for (var t = this.pointers, n = [], i = 0; i < e.changedTouches.length; i++) for (var a = e.changedTouches[i], o = 1; o < t.length; o++) {
				var s = t[o];
				if (s.active && s.identifier === a.identifier) {
					var c = document.elementFromPoint(a.clientX, a.clientY) === this.canvas;
					!this.isOver && c ? this.setCanvasOver(e) : this.isOver && !c && this.setCanvasOut(e), this.isOver && (s.touchmove(a, e), this.activePointer = s, n.push(s));
					break;
				}
			}
			this.updateInputPlugins(r.TOUCH_MOVE, n);
		},
		onTouchEnd: function(e) {
			for (var t = this.pointers, n = [], i = 0; i < e.changedTouches.length; i++) for (var a = e.changedTouches[i], o = 1; o < t.length; o++) {
				var s = t[o];
				if (s.active && s.identifier === a.identifier) {
					s.touchend(a, e), n.push(s);
					break;
				}
			}
			this.updateInputPlugins(r.TOUCH_END, n);
		},
		onTouchCancel: function(e) {
			for (var t = this.pointers, n = [], i = 0; i < e.changedTouches.length; i++) for (var a = e.changedTouches[i], o = 1; o < t.length; o++) {
				var s = t[o];
				if (s.active && s.identifier === a.identifier) {
					s.touchcancel(a, e), n.push(s);
					break;
				}
			}
			this.updateInputPlugins(r.TOUCH_CANCEL, n);
		},
		onMouseDown: function(e) {
			var t = this.mousePointer;
			t.down(e), t.updateMotion(), this.activePointer = t, this.updateInputPlugins(r.MOUSE_DOWN, this.mousePointerContainer);
		},
		onMouseMove: function(e) {
			var t = this.mousePointer;
			t.move(e), t.updateMotion(), this.activePointer = t, this.updateInputPlugins(r.MOUSE_MOVE, this.mousePointerContainer);
		},
		onMouseUp: function(e) {
			var t = this.mousePointer;
			t.up(e), t.updateMotion(), this.activePointer = t, this.updateInputPlugins(r.MOUSE_UP, this.mousePointerContainer);
		},
		onMouseWheel: function(e) {
			var t = this.mousePointer;
			t.wheel(e), this.activePointer = t, this.updateInputPlugins(r.MOUSE_WHEEL, this.mousePointerContainer);
		},
		onPointerLockChange: function(e) {
			var t = this.mouse.locked;
			this.mousePointer.locked = t, this.events.emit(a.POINTERLOCK_CHANGE, e, t);
		},
		inputCandidate: function(e, t) {
			var n = e.input;
			if (!n || !n.enabled || !e.willRender(t)) return !1;
			var r = !0, i = e.parentContainer;
			if (i) do {
				if (!i.willRender(t)) {
					r = !1;
					break;
				}
				i = i.parentContainer;
			} while (i);
			return r;
		},
		hitTest: function(e, t, n, r) {
			r === void 0 && (r = this._tempHitTest);
			var i = this._tempPoint, a = n.scrollX, o = n.scrollY;
			r.length = 0;
			var s = e.x, c = e.y;
			n.getWorldPoint(s, c, i), e.worldX = i.x, e.worldY = i.y;
			for (var l = {
				x: 0,
				y: 0
			}, u = this._tempMatrix, d = this._tempMatrix2, f = 0; f < t.length; f++) {
				var m = t[f];
				if (this.inputCandidate(m, n)) {
					var h = i.x + a * m.scrollFactorX - a, g = i.y + o * m.scrollFactorY - o;
					m.parentContainer ? (m.getWorldTransformMatrix(u, d), u.applyInverse(h, g, l)) : p(h, g, m.x, m.y, m.rotation, m.scaleX, m.scaleY, l), this.pointWithinHitArea(m, l.x, l.y) && r.push(m);
				}
			}
			return r;
		},
		pointWithinHitArea: function(e, t, n) {
			t += e.displayOriginX, n += e.displayOriginY;
			var r = e.input;
			return r && r.hitAreaCallback(r.hitArea, t, n, e) ? (r.localX = t, r.localY = n, !0) : !1;
		},
		pointWithinInteractiveObject: function(e, t, n) {
			return e.hitArea ? (t += e.gameObject.displayOriginX, n += e.gameObject.displayOriginY, e.localX = t, e.localY = n, e.hitAreaCallback(e.hitArea, t, n, e)) : !1;
		},
		transformPointer: function(e, t, n, r) {
			var i = e.position, a = e.prevPosition;
			a.x = i.x, a.y = i.y;
			var o = this.scaleManager.transformX(t), s = this.scaleManager.transformY(n), c = e.smoothFactor;
			!r || c === 0 ? (i.x = o, i.y = s) : (i.x = o * c + a.x * (1 - c), i.y = s * c + a.y * (1 - c));
		},
		destroy: function() {
			this.events.removeAllListeners(), this.game.events.off(o.PRE_RENDER), this.keyboard && this.keyboard.destroy(), this.mouse && this.mouse.destroy(), this.touch && this.touch.destroy();
			for (var e = 0; e < this.pointers.length; e++) this.pointers[e].destroy();
			this.pointers = [], this._tempHitTest = [], this._tempMatrix.destroy(), this.canvas = null, this.game = null;
		}
	});
})), $ = /* @__PURE__ */ e(((e, t) => {
	var n = {};
	t.exports = {
		install: function(e) {
			for (var t in n) e[t] = n[t];
		},
		register: function(e, t) {
			n[e] = t;
		},
		destroy: function() {
			n = {};
		}
	};
})), Wl = /* @__PURE__ */ e(((e, t) => {
	var n = c(), r = q(), i = J(), a = new n({
		initialize: function(e) {
			this.scene = e, this.systems = e.sys, this.events = e.sys.events, this.displayList, this.updateList, this.events.once(i.BOOT, this.boot, this), this.events.on(i.START, this.start, this);
		},
		boot: function() {
			this.displayList = this.systems.displayList, this.updateList = this.systems.updateList, this.events.once(i.DESTROY, this.destroy, this);
		},
		start: function() {
			this.events.once(i.SHUTDOWN, this.shutdown, this);
		},
		shutdown: function() {
			this.events.off(i.SHUTDOWN, this.shutdown, this);
		},
		destroy: function() {
			this.shutdown(), this.events.off(i.START, this.start, this), this.scene = null, this.systems = null, this.events = null, this.displayList = null, this.updateList = null;
		}
	});
	a.register = function(e, t) {
		a.prototype.hasOwnProperty(e) || (a.prototype[e] = t);
	}, a.remove = function(e) {
		a.prototype.hasOwnProperty(e) && delete a.prototype[e];
	}, r.register("GameObjectCreator", a, "make"), t.exports = a;
})), Gl = /* @__PURE__ */ e(((e, t) => {
	var n = c(), r = B(), a = D(), o = $(), s = Wl(), l = Y(), u = V(), d = q(), f = nt(), p = i();
	t.exports = new n({
		Extends: a,
		initialize: function(e) {
			a.call(this), this.game = e, this.plugins = [], this.scenePlugins = [], this._pendingGlobal = [], this._pendingScene = [], e.isBooted || e.config.renderType === p.HEADLESS ? this.boot() : e.events.once(r.BOOT, this.boot, this);
		},
		boot: function() {
			var e, t, n, i, a, o, s, c = this.game.config, l = c.installGlobalPlugins;
			for (l = l.concat(this._pendingGlobal), e = 0; e < l.length; e++) t = l[e], n = u(t, "key", null), i = u(t, "plugin", null), a = u(t, "start", !1), o = u(t, "mapping", null), s = u(t, "data", null), n && (i ? this.install(n, i, a, o, s) : console.warn("Missing `plugin` for key: " + n));
			for (l = c.installScenePlugins, l = l.concat(this._pendingScene), e = 0; e < l.length; e++) t = l[e], n = u(t, "key", null), i = u(t, "plugin", null), o = u(t, "mapping", null), n && (i ? this.installScenePlugin(n, i, o) : console.warn("Missing `plugin` for key: " + n));
			this._pendingGlobal = [], this._pendingScene = [], this.game.events.once(r.DESTROY, this.destroy, this);
		},
		addToScene: function(e, t, n) {
			var r, i, a, o = this.game, s = e.scene, c = e.settings.map, l = e.settings.isBooted;
			for (r = 0; r < t.length; r++) i = t[r], o[i] ? (e[i] = o[i], c.hasOwnProperty(i) && (s[c[i]] = e[i])) : i === "game" && c.hasOwnProperty(i) && (s[c[i]] = o);
			for (var u = 0; u < n.length; u++) for (a = n[u], r = 0; r < a.length; r++) if (i = a[r], d.hasCore(i)) {
				var f = d.getCore(i), p = f.mapping, m = new f.plugin(s, this, p);
				e[p] = m, f.custom ? s[p] = m : c.hasOwnProperty(p) && (s[c[p]] = m), l && m.boot();
			}
			for (a = this.plugins, r = 0; r < a.length; r++) {
				var h = a[r];
				h.mapping && (s[h.mapping] = h.plugin);
			}
		},
		getDefaultScenePlugins: function() {
			var e = this.game.config.defaultPlugins;
			return e = e.concat(this.scenePlugins), e;
		},
		installScenePlugin: function(e, t, n, r, i) {
			if (i === void 0 && (i = !1), typeof t != "function") console.warn("Invalid Scene Plugin: " + e);
			else {
				if (d.hasCore(e) || d.register(e, t, n, !0), this.scenePlugins.indexOf(e) === -1) this.scenePlugins.push(e);
				else if (!i && d.hasCore(e)) {
					console.warn("Scene Plugin key in use: " + e);
					return;
				}
				if (r) {
					var a = new t(r, this, e);
					r.sys[e] = a, n && n !== "" && (r[n] = a), a.boot();
				}
			}
		},
		install: function(e, t, n, r, i) {
			if (n === void 0 && (n = !1), r === void 0 && (r = null), i === void 0 && (i = null), typeof t != "function") return console.warn("Invalid Plugin: " + e), null;
			if (d.hasCustom(e)) return console.warn("Plugin key in use: " + e), null;
			if (r !== null && (n = !0), !this.game.isBooted) this._pendingGlobal.push({
				key: e,
				plugin: t,
				start: n,
				mapping: r,
				data: i
			});
			else if (d.registerCustom(e, t, r, i), n) return this.start(e);
			return null;
		},
		getIndex: function(e) {
			for (var t = this.plugins, n = 0; n < t.length; n++) if (t[n].key === e) return n;
			return -1;
		},
		getEntry: function(e) {
			var t = this.getIndex(e);
			if (t !== -1) return this.plugins[t];
		},
		isActive: function(e) {
			var t = this.getEntry(e);
			return t && t.active;
		},
		start: function(e, t) {
			t === void 0 && (t = e);
			var n = this.getEntry(t);
			return n && !n.active ? (n.active = !0, n.plugin.start()) : n ||= this.createEntry(e, t), n ? n.plugin : null;
		},
		createEntry: function(e, t) {
			var n = d.getCustom(e);
			if (n) {
				var r = new n.plugin(this);
				n = {
					key: t,
					plugin: r,
					active: !0,
					mapping: n.mapping,
					data: n.data
				}, this.plugins.push(n), r.init(n.data), r.start();
			}
			return n;
		},
		stop: function(e) {
			var t = this.getEntry(e);
			return t && t.active && (t.active = !1, t.plugin.stop()), this;
		},
		get: function(e, t) {
			t === void 0 && (t = !0);
			var n = this.getEntry(e);
			if (n) return n.plugin;
			var r = this.getClass(e);
			return r && t ? (n = this.createEntry(e, e), n ? n.plugin : null) : r || null;
		},
		getClass: function(e) {
			return d.getCustomClass(e);
		},
		removeGlobalPlugin: function(e) {
			var t = this.getEntry(e);
			t && f(this.plugins, t), d.removeCustom(e);
		},
		removeScenePlugin: function(e) {
			f(this.scenePlugins, e), d.remove(e);
		},
		registerGameObject: function(e, t, n) {
			return t && l.register(e, t), n && s.register(e, n), this;
		},
		removeGameObject: function(e, t, n) {
			return t === void 0 && (t = !0), n === void 0 && (n = !0), t && l.remove(e), n && s.remove(e), this;
		},
		registerFileType: function(e, t, n) {
			o.register(e, t), n && n.sys.load && (n.sys.load[e] = t);
		},
		destroy: function() {
			for (var e = 0; e < this.plugins.length; e++) this.plugins[e].plugin.destroy();
			d.destroyCustomPlugins(), this.game.noReturn && d.destroyCorePlugins(), this.game = null, this.plugins = [], this.scenePlugins = [];
		}
	});
})), Kl = /* @__PURE__ */ e(((e, t) => {
	var n = s(), r = c(), i = Pa(), a = K(), o = new r({
		initialize: function(e, t, n, r) {
			e === void 0 && (e = 0), t === void 0 && (t = e), n === void 0 && (n = 0), r === void 0 && (r = null), this._width = e, this._height = t, this._parent = r, this.aspectMode = n, this.aspectRatio = t === 0 ? 1 : e / t, this.minWidth = 0, this.minHeight = 0, this.maxWidth = Number.MAX_VALUE, this.maxHeight = Number.MAX_VALUE, this.snapTo = new a();
		},
		setAspectMode: function(e) {
			return e === void 0 && (e = 0), this.aspectMode = e, this.setSize(this._width, this._height);
		},
		setSnap: function(e, t) {
			return e === void 0 && (e = 0), t === void 0 && (t = e), this.snapTo.set(e, t), this.setSize(this._width, this._height);
		},
		setParent: function(e) {
			return this._parent = e, this.setSize(this._width, this._height);
		},
		setMin: function(e, t) {
			return e === void 0 && (e = 0), t === void 0 && (t = e), this.minWidth = n(e, 0, this.maxWidth), this.minHeight = n(t, 0, this.maxHeight), this.setSize(this._width, this._height);
		},
		setMax: function(e, t) {
			return e === void 0 && (e = Number.MAX_VALUE), t === void 0 && (t = e), this.maxWidth = n(e, this.minWidth, Number.MAX_VALUE), this.maxHeight = n(t, this.minHeight, Number.MAX_VALUE), this.setSize(this._width, this._height);
		},
		setSize: function(e, t) {
			switch (e === void 0 && (e = 0), t === void 0 && (t = e), this.aspectMode) {
				case o.NONE:
					this._width = this.getNewWidth(i(e, this.snapTo.x)), this._height = this.getNewHeight(i(t, this.snapTo.y)), this.aspectRatio = this._height === 0 ? 1 : this._width / this._height;
					break;
				case o.WIDTH_CONTROLS_HEIGHT:
					this._width = this.getNewWidth(i(e, this.snapTo.x)), this._height = this.getNewHeight(this._width * (1 / this.aspectRatio), !1);
					break;
				case o.HEIGHT_CONTROLS_WIDTH:
					this._height = this.getNewHeight(i(t, this.snapTo.y)), this._width = this.getNewWidth(this._height * this.aspectRatio, !1);
					break;
				case o.FIT:
					this.constrain(e, t, !0);
					break;
				case o.ENVELOP: this.constrain(e, t, !1);
			}
			return this;
		},
		setAspectRatio: function(e) {
			return this.aspectRatio = e, this.setSize(this._width, this._height);
		},
		resize: function(e, t) {
			return this._width = this.getNewWidth(i(e, this.snapTo.x)), this._height = this.getNewHeight(i(t, this.snapTo.y)), this.aspectRatio = this._height === 0 ? 1 : this._width / this._height, this;
		},
		getNewWidth: function(e, t) {
			return t === void 0 && (t = !0), e = n(e, this.minWidth, this.maxWidth), t && this._parent && e > this._parent.width && (e = Math.max(this.minWidth, this._parent.width)), e;
		},
		getNewHeight: function(e, t) {
			return t === void 0 && (t = !0), e = n(e, this.minHeight, this.maxHeight), t && this._parent && e > this._parent.height && (e = Math.max(this.minHeight, this._parent.height)), e;
		},
		constrain: function(e, t, n) {
			e === void 0 && (e = 0), t === void 0 && (t = e), n === void 0 && (n = !0), e = this.getNewWidth(e), t = this.getNewHeight(t);
			var r = this.snapTo, a = t === 0 ? 1 : e / t;
			return n && this.aspectRatio > a || !n && this.aspectRatio < a ? (e = i(e, r.x), t = e / this.aspectRatio, r.y > 0 && (t = i(t, r.y), e = t * this.aspectRatio)) : (n && this.aspectRatio < a || !n && this.aspectRatio > a) && (t = i(t, r.y), e = t * this.aspectRatio, r.x > 0 && (e = i(e, r.x), t = e * (1 / this.aspectRatio))), this._width = e, this._height = t, this;
		},
		fitTo: function(e, t) {
			return this.constrain(e, t, !0);
		},
		envelop: function(e, t) {
			return this.constrain(e, t, !1);
		},
		setWidth: function(e) {
			return this.setSize(e, this._height);
		},
		setHeight: function(e) {
			return this.setSize(this._width, e);
		},
		toString: function() {
			return "[{ Size (width=" + this._width + " height=" + this._height + " aspectRatio=" + this.aspectRatio + " aspectMode=" + this.aspectMode + ") }]";
		},
		setCSS: function(e) {
			e && e.style && (e.style.width = this._width + "px", e.style.height = this._height + "px");
		},
		copy: function(e) {
			return e.setAspectMode(this.aspectMode), e.aspectRatio = this.aspectRatio, e.setSize(this.width, this.height);
		},
		destroy: function() {
			this._parent = null, this.snapTo = null;
		},
		width: {
			get: function() {
				return this._width;
			},
			set: function(e) {
				this.setSize(e, this._height);
			}
		},
		height: {
			get: function() {
				return this._height;
			},
			set: function(e) {
				this.setSize(this._width, e);
			}
		}
	});
	o.NONE = 0, o.WIDTH_CONTROLS_HEIGHT = 1, o.HEIGHT_CONTROLS_WIDTH = 2, o.FIT = 3, o.ENVELOP = 4, t.exports = o;
})), ql = /* @__PURE__ */ e(((e, t) => {
	var n = Fc(), r = c(), i = s(), a = D(), o = Ii(), l = B(), u = Ac(), d = Lc(), f = Ic(), p = X(), m = en(), h = Kl(), g = Pa(), _ = K(), v = ki();
	t.exports = new r({
		Extends: a,
		initialize: function(e) {
			a.call(this), this.game = e, this.canvas, this.canvasBounds = new m(), this.parent = null, this.parentIsWindow = !1, this.parentSize = new h(), this.gameSize = new h(), this.baseSize = new h(), this.displaySize = new h(), this.scaleMode = n.SCALE_MODE.NONE, this.zoom = 1, this._resetZoom = !1, this.displayScale = new _(1, 1), this.autoRound = !1, this.autoCenter = n.CENTER.NO_CENTER, this.orientation = n.ORIENTATION.LANDSCAPE, this.fullscreen, this.fullscreenTarget = null, this._createdFullscreenTarget = !1, this.dirty = !1, this.resizeInterval = 500, this._lastCheck = 0, this._checkOrientation = !1, this.domlisteners = {
				orientationChange: p,
				windowResize: p,
				fullScreenChange: p,
				fullScreenError: p
			};
		},
		preBoot: function() {
			this.parseConfig(this.game.config), this.game.events.once(l.BOOT, this.boot, this);
		},
		boot: function() {
			var e = this.game;
			this.canvas = e.canvas, this.fullscreen = e.device.fullscreen;
			var t = this.scaleMode;
			t !== n.SCALE_MODE.RESIZE && t !== n.SCALE_MODE.EXPAND && this.displaySize.setAspectMode(t), t === n.SCALE_MODE.NONE ? this.resize(this.width, this.height) : (this.getParentBounds(), this.parentSize.width > 0 && this.parentSize.height > 0 && this.displaySize.setParent(this.parentSize), this.refresh()), e.events.on(l.PRE_STEP, this.step, this), e.events.once(l.READY, this.refresh, this), e.events.once(l.DESTROY, this.destroy, this), this.startListeners();
		},
		parseConfig: function(e) {
			this.getParent(e), this.getParentBounds();
			var t = e.width, r = e.height, i = e.scaleMode, a = e.zoom, o = e.autoRound;
			if (typeof t == "string") {
				if (t.substr(-1) !== "%") t = parseInt(t, 10);
				else {
					var s = this.parentSize.width;
					s === 0 && (s = window.innerWidth);
					var c = parseInt(t, 10) / 100;
					t = Math.floor(s * c);
				}
			}
			if (typeof r == "string") {
				if (r.substr(-1) !== "%") r = parseInt(r, 10);
				else {
					var l = this.parentSize.height;
					l === 0 && (l = window.innerHeight);
					var u = parseInt(r, 10) / 100;
					r = Math.floor(l * u);
				}
			}
			this.scaleMode = i, this.autoRound = o, this.autoCenter = e.autoCenter, this.resizeInterval = e.resizeInterval, o && (t = Math.floor(t), r = Math.floor(r)), this.gameSize.setSize(t, r), a === n.ZOOM.MAX_ZOOM && (a = this.getMaxZoom()), this.zoom = a, a !== 1 && (this._resetZoom = !0), this.baseSize.setSize(t, r), o && (this.baseSize.width = Math.floor(this.baseSize.width), this.baseSize.height = Math.floor(this.baseSize.height)), e.minWidth > 0 && this.displaySize.setMin(e.minWidth * a, e.minHeight * a), e.maxWidth > 0 && this.displaySize.setMax(e.maxWidth * a, e.maxHeight * a), this.displaySize.setSize(t, r), (e.snapWidth > 0 || e.snapHeight > 0) && this.displaySize.setSnap(e.snapWidth, e.snapHeight), this.orientation = f(t, r);
		},
		getParent: function(e) {
			var t = e.parent;
			if (t !== null) {
				if (this.parent = d(t), this.parentIsWindow = this.parent === document.body, e.expandParent && e.scaleMode !== n.SCALE_MODE.NONE) {
					var r = this.parent.getBoundingClientRect();
					(this.parentIsWindow || r.height === 0) && (document.documentElement.style.height = "100%", document.body.style.height = "100%", r = this.parent.getBoundingClientRect(), !this.parentIsWindow && r.height === 0 && (this.parent.style.overflow = "hidden", this.parent.style.width = "100%", this.parent.style.height = "100%"));
				}
				e.fullscreenTarget && !this.fullscreenTarget && (this.fullscreenTarget = d(e.fullscreenTarget));
			}
		},
		getParentBounds: function() {
			if (!this.parent) return !1;
			var e = this.parentSize, t = this.parent.getBoundingClientRect();
			this.parentIsWindow && this.game.device.os.iOS && (t.height = u(!0));
			var n = t.width, r = t.height;
			if (e.width !== n || e.height !== r) return e.setSize(n, r), !0;
			if (this.canvas) {
				var i = this.canvasBounds, a = this.canvas.getBoundingClientRect();
				if (a.x !== i.x || a.y !== i.y) return !0;
			}
			return !1;
		},
		lockOrientation: function(e) {
			var t = screen.lockOrientation || screen.mozLockOrientation || screen.msLockOrientation;
			return t ? t.call(screen, e) : !1;
		},
		setParentSize: function(e, t) {
			return this.parentSize.setSize(e, t), this.refresh();
		},
		setGameSize: function(e, t) {
			var n = this.autoRound;
			n && (e = Math.floor(e), t = Math.floor(t));
			var r = this.width, i = this.height;
			return this.gameSize.resize(e, t), this.baseSize.resize(e, t), n && (this.baseSize.width = Math.floor(this.baseSize.width), this.baseSize.height = Math.floor(this.baseSize.height)), this.displaySize.setAspectRatio(e / t), this.canvas.width = this.baseSize.width, this.canvas.height = this.baseSize.height, this.refresh(r, i);
		},
		resize: function(e, t) {
			var n = this.zoom, r = this.autoRound;
			r && (e = Math.floor(e), t = Math.floor(t));
			var i = this.width, a = this.height;
			this.gameSize.resize(e, t), this.baseSize.resize(e, t), r && (this.baseSize.width = Math.floor(this.baseSize.width), this.baseSize.height = Math.floor(this.baseSize.height)), this.displaySize.setSize(e * n, t * n), this.canvas.width = this.baseSize.width, this.canvas.height = this.baseSize.height;
			var o = this.canvas.style, s = e * n, c = t * n;
			return r && (s = Math.floor(s), c = Math.floor(c)), (s !== e || c !== t) && (o.width = s + "px", o.height = c + "px"), this.refresh(i, a);
		},
		setZoom: function(e) {
			return this.zoom = e, this._resetZoom = !0, this.refresh();
		},
		setMaxZoom: function() {
			return this.zoom = this.getMaxZoom(), this._resetZoom = !0, this.refresh();
		},
		setSnap: function(e, t) {
			return e === void 0 && (e = 0), t === void 0 && (t = e), this.displaySize.setSnap(e, t), this.refresh();
		},
		refresh: function(e, t) {
			e === void 0 && (e = this.width), t === void 0 && (t = this.height), this.updateScale(), this.updateBounds(), this.updateOrientation(), this.displayScale.set(this.baseSize.width / this.canvasBounds.width, this.baseSize.height / this.canvasBounds.height);
			var n = this.game.domContainer;
			if (n) {
				this.baseSize.setCSS(n);
				var r = this.canvas.style, i = n.style;
				i.transform = "scale(" + this.displaySize.width / this.baseSize.width + "," + this.displaySize.height / this.baseSize.height + ")", i.marginLeft = r.marginLeft, i.marginTop = r.marginTop;
			}
			return this.emit(o.RESIZE, this.gameSize, this.baseSize, this.displaySize, e, t), this;
		},
		updateOrientation: function() {
			if (this._checkOrientation) {
				this._checkOrientation = !1;
				var e = f(this.width, this.height);
				e !== this.orientation && (this.orientation = e, this.emit(o.ORIENTATION_CHANGE, e));
			}
		},
		updateScale: function() {
			var e = this.canvas.style, t = this.gameSize.width, r = this.gameSize.height, a, o, s = this.zoom, c = this.autoRound;
			if (this.scaleMode === n.SCALE_MODE.NONE) this.displaySize.setSize(t * s, r * s), a = this.displaySize.width, o = this.displaySize.height, c && (a = Math.floor(a), o = Math.floor(o)), this._resetZoom &&= (e.width = a + "px", e.height = o + "px", !1);
			else if (this.scaleMode === n.SCALE_MODE.RESIZE) this.displaySize.setSize(this.parentSize.width, this.parentSize.height), this.gameSize.setSize(this.displaySize.width, this.displaySize.height), this.baseSize.setSize(this.displaySize.width, this.displaySize.height), a = this.displaySize.width, o = this.displaySize.height, c && (a = Math.floor(a), o = Math.floor(o)), this.canvas.width = a, this.canvas.height = o;
			else if (this.scaleMode === n.SCALE_MODE.EXPAND) {
				var l = this.game.config.width, u = this.game.config.height, d = this.parentSize.width, f = this.parentSize.height, p = d / l, m = f / u, h, g;
				p < m ? (h = l, g = p === 0 ? u : f / p) : (h = m === 0 ? l : d / m, g = u);
				var _ = i(h, this.displaySize.minWidth, this.displaySize.maxWidth), v = i(g, this.displaySize.minHeight, this.displaySize.maxHeight);
				this.baseSize.setSize(_, v), this.gameSize.setSize(_, v), c && (_ = Math.floor(_), v = Math.floor(v)), this.canvas.width = _, this.canvas.height = v;
				var y = _ / h * d, b = v / g * f;
				this.displaySize.setSize(y, b), a = this.displaySize.width, o = this.displaySize.height, c && (a = Math.floor(a), o = Math.floor(o)), e.width = a + "px", e.height = o + "px";
			} else this.displaySize.setSize(this.parentSize.width, this.parentSize.height), a = this.displaySize.width, o = this.displaySize.height, c && (a = Math.floor(a), o = Math.floor(o)), e.width = a + "px", e.height = o + "px";
			this.getParentBounds(), this.updateCenter();
		},
		getMaxZoom: function() {
			var e = g(this.parentSize.width, this.gameSize.width, 0, !0), t = g(this.parentSize.height, this.gameSize.height, 0, !0);
			return Math.max(Math.min(e, t), 1);
		},
		updateCenter: function() {
			var e = this.autoCenter;
			if (e !== n.CENTER.NO_CENTER) {
				var t = this.canvas, r = t.style, i = t.getBoundingClientRect(), a = i.width, o = i.height, s = Math.floor((this.parentSize.width - a) / 2), c = Math.floor((this.parentSize.height - o) / 2);
				e === n.CENTER.CENTER_HORIZONTALLY ? c = 0 : e === n.CENTER.CENTER_VERTICALLY && (s = 0), r.marginLeft = s + "px", r.marginTop = c + "px";
			}
		},
		updateBounds: function() {
			var e = this.canvasBounds, t = this.canvas.getBoundingClientRect();
			e.x = t.left + (window.pageXOffset || 0) - (document.documentElement.clientLeft || 0), e.y = t.top + (window.pageYOffset || 0) - (document.documentElement.clientTop || 0), e.width = t.width, e.height = t.height;
		},
		transformX: function(e) {
			return (e - this.canvasBounds.left) * this.displayScale.x;
		},
		transformY: function(e) {
			return (e - this.canvasBounds.top) * this.displayScale.y;
		},
		startFullscreen: function(e) {
			e === void 0 && (e = { navigationUI: "hide" });
			var t = this.fullscreen;
			if (!t.available) this.emit(o.FULLSCREEN_UNSUPPORTED);
			else if (!t.active) {
				var n = this.getFullscreenTarget();
				t.keyboard ? n[t.request](Element.ALLOW_KEYBOARD_INPUT) : n[t.request](e);
			}
		},
		fullscreenSuccessHandler: function() {
			this.getParentBounds(), this.refresh(), this.emit(o.ENTER_FULLSCREEN);
		},
		fullscreenErrorHandler: function(e) {
			this.removeFullscreenTarget(), this.emit(o.FULLSCREEN_FAILED, e);
		},
		getFullscreenTarget: function() {
			if (!this.fullscreenTarget) {
				var e = document.createElement("div");
				e.style.margin = "0", e.style.padding = "0", e.style.width = "100%", e.style.height = "100%", this.fullscreenTarget = e, this._createdFullscreenTarget = !0;
			}
			return this._createdFullscreenTarget && (this.canvas.parentNode.insertBefore(this.fullscreenTarget, this.canvas), this.fullscreenTarget.appendChild(this.canvas)), this.fullscreenTarget;
		},
		removeFullscreenTarget: function() {
			if (this._createdFullscreenTarget) {
				var e = this.fullscreenTarget;
				if (e && e.parentNode) {
					var t = e.parentNode;
					t.insertBefore(this.canvas, e), t.removeChild(e);
				}
			}
		},
		stopFullscreen: function() {
			var e = this.fullscreen;
			if (!e.available) return this.emit(o.FULLSCREEN_UNSUPPORTED), !1;
			e.active && document[e.cancel](), this.removeFullscreenTarget();
		},
		leaveFullScreenSuccessHandler: function() {
			this.getParentBounds(), this.emit(o.LEAVE_FULLSCREEN), this.refresh();
		},
		toggleFullscreen: function(e) {
			this.fullscreen.active ? this.stopFullscreen() : this.startFullscreen(e);
		},
		startListeners: function() {
			var e = this, t = this.domlisteners;
			t.orientationChange = function() {
				e.updateBounds(), e._checkOrientation = !0, e.dirty = !0, e.refresh();
			}, t.windowResize = function() {
				e.updateBounds(), e.dirty = !0;
			}, screen.orientation && screen.orientation.addEventListener ? screen.orientation.addEventListener("change", t.orientationChange, !1) : window.addEventListener("orientationchange", t.orientationChange, !1), window.addEventListener("resize", t.windowResize, !1), this.fullscreen.available && (t.fullScreenChange = function(t) {
				return e.onFullScreenChange(t);
			}, t.fullScreenError = function(t) {
				return e.onFullScreenError(t);
			}, [
				"webkit",
				"moz",
				""
			].forEach(function(e) {
				document.addEventListener(e + "fullscreenchange", t.fullScreenChange, !1), document.addEventListener(e + "fullscreenerror", t.fullScreenError, !1);
			}), document.addEventListener("MSFullscreenChange", t.fullScreenChange, !1), document.addEventListener("MSFullscreenError", t.fullScreenError, !1));
		},
		onFullScreenChange: function() {
			document.fullscreenElement || document.webkitFullscreenElement || document.msFullscreenElement || document.mozFullScreenElement ? this.fullscreenSuccessHandler() : (this.stopFullscreen(), this.leaveFullScreenSuccessHandler());
		},
		onFullScreenError: function() {
			this.removeFullscreenTarget();
		},
		getViewPort: function(e, t) {
			e instanceof v || (t = e, e = void 0), t === void 0 && (t = new m());
			var n = this.baseSize, r = this.parentSize, i = this.canvasBounds, a = this.displayScale, o = i.x >= 0 ? 0 : -(i.x * a.x), s = i.y >= 0 ? 0 : -(i.y * a.y), c = r.width >= i.width ? n.width : n.width - (i.width - r.width) * a.x, l = r.height >= i.height ? n.height : n.height - (i.height - r.height) * a.y;
			return t.setTo(o, s, c, l), e && (t.width /= e.zoomX, t.height /= e.zoomY, t.centerX = e.centerX + e.scrollX, t.centerY = e.centerY + e.scrollY), t;
		},
		step: function(e, t) {
			this.parent && (this._lastCheck += t, (this.dirty || this._lastCheck > this.resizeInterval) && (this.getParentBounds() && this.refresh(), this.dirty = !1, this._lastCheck = 0));
		},
		stopListeners: function() {
			var e = this.domlisteners;
			screen.orientation && screen.orientation.addEventListener ? screen.orientation.removeEventListener("change", e.orientationChange, !1) : window.removeEventListener("orientationchange", e.orientationChange, !1), window.removeEventListener("resize", e.windowResize, !1), [
				"webkit",
				"moz",
				""
			].forEach(function(t) {
				document.removeEventListener(t + "fullscreenchange", e.fullScreenChange, !1), document.removeEventListener(t + "fullscreenerror", e.fullScreenError, !1);
			}), document.removeEventListener("MSFullscreenChange", e.fullScreenChange, !1), document.removeEventListener("MSFullscreenError", e.fullScreenError, !1);
		},
		destroy: function() {
			this.removeAllListeners(), this.stopListeners(), this.game = null, this.canvas = null, this.canvasBounds = null, this.parent = null, this.fullscreenTarget = null, this.parentSize.destroy(), this.gameSize.destroy(), this.baseSize.destroy(), this.displaySize.destroy();
		},
		isFullscreen: { get: function() {
			return this.fullscreen.active;
		} },
		width: { get: function() {
			return this.gameSize.width;
		} },
		height: { get: function() {
			return this.gameSize.height;
		} },
		isPortrait: { get: function() {
			return this.orientation === n.ORIENTATION.PORTRAIT;
		} },
		isLandscape: { get: function() {
			return this.orientation === n.ORIENTATION.LANDSCAPE;
		} },
		isGamePortrait: { get: function() {
			return this.height > this.width;
		} },
		isGameLandscape: { get: function() {
			return this.width > this.height;
		} }
	});
})), Jl = /* @__PURE__ */ e(((e, t) => {
	t.exports = {
		PENDING: 0,
		INIT: 1,
		START: 2,
		LOADING: 3,
		CREATING: 4,
		RUNNING: 5,
		PAUSED: 6,
		SLEEPING: 7,
		SHUTDOWN: 8,
		DESTROYED: 9
	};
})), Yl = /* @__PURE__ */ e(((e, t) => {
	t.exports = "addfile";
})), Xl = /* @__PURE__ */ e(((e, t) => {
	t.exports = "complete";
})), Zl = /* @__PURE__ */ e(((e, t) => {
	t.exports = "filecomplete";
})), Ql = /* @__PURE__ */ e(((e, t) => {
	t.exports = "filecomplete-";
})), $l = /* @__PURE__ */ e(((e, t) => {
	t.exports = "loaderror";
})), eu = /* @__PURE__ */ e(((e, t) => {
	t.exports = "load";
})), tu = /* @__PURE__ */ e(((e, t) => {
	t.exports = "fileprogress";
})), nu = /* @__PURE__ */ e(((e, t) => {
	t.exports = "postprocess";
})), ru = /* @__PURE__ */ e(((e, t) => {
	t.exports = "progress";
})), iu = /* @__PURE__ */ e(((e, t) => {
	t.exports = "start";
})), au = /* @__PURE__ */ e(((e, t) => {
	t.exports = {
		ADD: Yl(),
		COMPLETE: Xl(),
		FILE_COMPLETE: Zl(),
		FILE_KEY_COMPLETE: Ql(),
		FILE_LOAD_ERROR: $l(),
		FILE_LOAD: eu(),
		FILE_PROGRESS: tu(),
		POST_PROCESS: nu(),
		PROGRESS: ru(),
		START: iu()
	};
})), ou = /* @__PURE__ */ e(((e, t) => {
	t.exports = function(e) {
		return e && e[0].toUpperCase() + e.slice(1);
	};
})), su = /* @__PURE__ */ e(((e, t) => {
	var n = V(), r = ou();
	t.exports = function(e) {
		var t = e.game.config.defaultPhysicsSystem, i = n(e.settings, "physics", !1);
		if (t || i) {
			var a = [];
			if (t && a.push(r(t + "Physics")), i) for (var o in i) o = r(o.concat("Physics")), a.indexOf(o) === -1 && a.push(o);
			return a;
		}
	};
})), cu = /* @__PURE__ */ e(((e, t) => {
	var n = V();
	t.exports = function(e) {
		var t = e.plugins.getDefaultScenePlugins(), r = n(e.settings, "plugins", !1);
		return Array.isArray(r) ? r : t || [];
	};
})), lu = /* @__PURE__ */ e(((e, t) => {
	t.exports = function(e) {
		var t = {};
		for (var n in e) t[n] = Array.isArray(e[n]) ? e[n].slice(0) : e[n];
		return t;
	};
})), uu = /* @__PURE__ */ e(((e, t) => {
	var n = lu();
	t.exports = function(e, t) {
		var r = n(e);
		for (var i in t) r.hasOwnProperty(i) || (r[i] = t[i]);
		return r;
	};
})), du = /* @__PURE__ */ e(((e, t) => {
	t.exports = {
		game: "game",
		renderer: "renderer",
		anims: "anims",
		cache: "cache",
		plugins: "plugins",
		registry: "registry",
		scale: "scale",
		sound: "sound",
		textures: "textures",
		events: "events",
		cameras: "cameras",
		add: "add",
		make: "make",
		scenePlugin: "scene",
		displayList: "children",
		lights: "lights",
		data: "data",
		input: "input",
		load: "load",
		time: "time",
		tweens: "tweens",
		arcadePhysics: "physics",
		impactPhysics: "impact",
		matterPhysics: "matter"
	};
})), fu = /* @__PURE__ */ e(((e, t) => {
	var n = Jl(), r = C(), i = uu(), a = du();
	t.exports = { create: function(e) {
		return typeof e == "string" ? e = { key: e } : e === void 0 && (e = {}), {
			status: n.PENDING,
			key: r(e, "key", ""),
			active: r(e, "active", !1),
			visible: r(e, "visible", !0),
			isBooted: !1,
			isTransition: !1,
			transitionFrom: null,
			transitionDuration: 0,
			transitionAllowInput: !0,
			data: {},
			pack: r(e, "pack", !1),
			cameras: r(e, "cameras", null),
			map: r(e, "map", i(a, r(e, "mapAdd", {}))),
			physics: r(e, "physics", {}),
			loader: r(e, "loader", {}),
			plugins: r(e, "plugins", !1),
			input: r(e, "input", {})
		};
	} };
})), pu = /* @__PURE__ */ e(((e, t) => {
	var n = c(), r = Jl(), i = zi(), a = J(), o = su(), s = cu(), l = X(), u = fu();
	t.exports = new n({
		initialize: function(e, t) {
			this.scene = e, this.game, this.renderer, this.config = t, this.settings = u.create(t), this.canvas, this.context, this.anims, this.cache, this.plugins, this.registry, this.scale, this.sound, this.textures, this.add, this.cameras, this.displayList, this.events, this.make, this.scenePlugin, this.updateList, this.sceneUpdate = l;
		},
		init: function(e) {
			this.settings.status = r.INIT, this.sceneUpdate = l, this.game = e, this.renderer = e.renderer, this.canvas = e.canvas, this.context = e.context;
			var t = e.plugins;
			this.plugins = t, t.addToScene(this, i.Global, [
				i.CoreScene,
				s(this),
				o(this)
			]), this.events.emit(a.BOOT, this), this.settings.isBooted = !0;
		},
		step: function(e, t) {
			var n = this.events;
			n.emit(a.PRE_UPDATE, e, t), n.emit(a.UPDATE, e, t), this.sceneUpdate.call(this.scene, e, t), n.emit(a.POST_UPDATE, e, t);
		},
		render: function(e) {
			var t = this.displayList;
			t.depthSort(), this.events.emit(a.PRE_RENDER, e), this.cameras.render(e, t), this.events.emit(a.RENDER, e);
		},
		queueDepthSort: function() {
			this.displayList.queueDepthSort();
		},
		depthSort: function() {
			this.displayList.depthSort();
		},
		pause: function(e) {
			var t = this.settings, n = this.getStatus();
			return n !== r.CREATING && n !== r.RUNNING ? console.warn("Cannot pause non-running Scene", t.key) : this.settings.active && (t.status = r.PAUSED, t.active = !1, this.events.emit(a.PAUSE, this, e)), this;
		},
		resume: function(e) {
			var t = this.events, n = this.settings;
			return this.settings.active || (n.status = r.RUNNING, n.active = !0, t.emit(a.RESUME, this, e)), this;
		},
		sleep: function(e) {
			var t = this.settings, n = this.getStatus();
			return n !== r.CREATING && n !== r.RUNNING ? console.warn("Cannot sleep non-running Scene", t.key) : (t.status = r.SLEEPING, t.active = !1, t.visible = !1, this.events.emit(a.SLEEP, this, e)), this;
		},
		wake: function(e) {
			var t = this.events, n = this.settings;
			return n.status = r.RUNNING, n.active = !0, n.visible = !0, t.emit(a.WAKE, this, e), n.isTransition && t.emit(a.TRANSITION_WAKE, n.transitionFrom, n.transitionDuration), this;
		},
		getData: function() {
			return this.settings.data;
		},
		getStatus: function() {
			return this.settings.status;
		},
		canInput: function() {
			var e = this.settings.status;
			return e > r.PENDING && e <= r.RUNNING;
		},
		isSleeping: function() {
			return this.settings.status === r.SLEEPING;
		},
		isActive: function() {
			return this.settings.status === r.RUNNING;
		},
		isPaused: function() {
			return this.settings.status === r.PAUSED;
		},
		isTransitioning: function() {
			return this.settings.isTransition || this.scenePlugin._target !== null;
		},
		isTransitionOut: function() {
			return this.scenePlugin._target !== null && this.scenePlugin._duration > 0;
		},
		isTransitionIn: function() {
			return this.settings.isTransition;
		},
		isVisible: function() {
			return this.settings.visible;
		},
		setVisible: function(e) {
			return this.settings.visible = e, this;
		},
		setActive: function(e, t) {
			return e ? this.resume(t) : this.pause(t);
		},
		start: function(e) {
			var t = this.events, n = this.settings;
			e && (n.data = e), n.status = r.START, n.active = !0, n.visible = !0, t.emit(a.START, this), t.emit(a.READY, this, e);
		},
		shutdown: function(e) {
			var t = this.events, n = this.settings;
			t.off(a.TRANSITION_INIT), t.off(a.TRANSITION_START), t.off(a.TRANSITION_COMPLETE), t.off(a.TRANSITION_OUT), n.status = r.SHUTDOWN, n.active = !1, n.visible = !1, t.emit(a.SHUTDOWN, this, e);
		},
		destroy: function() {
			var e = this.events, t = this.settings;
			t.status = r.DESTROYED, t.active = !1, t.visible = !1, e.emit(a.DESTROY, this), e.removeAllListeners();
			for (var n = [
				"scene",
				"game",
				"anims",
				"cache",
				"plugins",
				"registry",
				"sound",
				"textures",
				"add",
				"camera",
				"displayList",
				"events",
				"make",
				"scenePlugin",
				"updateList"
			], i = 0; i < n.length; i++) this[n[i]] = null;
		}
	});
})), mu = /* @__PURE__ */ e(((e, t) => {
	var n = c(), r = pu();
	t.exports = new n({
		initialize: function(e) {
			this.sys = new r(this, e), this.game, this.anims, this.cache, this.registry, this.sound, this.textures, this.events, this.cameras, this.add, this.make, this.scene, this.children, this.lights, this.data, this.input, this.load, this.time, this.tweens, this.physics, this.matter, this.scale, this.plugins, this.renderer;
		},
		update: function() {}
	});
})), hu = /* @__PURE__ */ e(((e, t) => {
	var n = c(), r = Jl(), i = J(), a = B(), o = C(), s = au(), l = X(), u = mu(), d = pu();
	t.exports = new n({
		initialize: function(e, t) {
			if (this.game = e, this.keys = {}, this.scenes = [], this._pending = [], this._start = [], this._queue = [], this._data = {}, this.isProcessing = !1, this.isBooted = !1, this.customViewports = 0, this.systemScene, t) {
				Array.isArray(t) || (t = [t]);
				for (var n = 0; n < t.length; n++) this._pending.push({
					key: "default",
					scene: t[n],
					autoStart: n === 0,
					data: {}
				});
			}
			e.events.once(a.READY, this.bootQueue, this);
		},
		bootQueue: function() {
			if (!this.isBooted) {
				this.systemScene = this.createSceneFromInstance("__SYSTEM", new u()), this.game.events.emit(a.SYSTEM_READY, this.systemScene, this);
				for (var e = 0, t, n, r; e < this._pending.length; e++) {
					t = this._pending[e], n = t.key, r = t.scene;
					var i;
					r instanceof u ? i = this.createSceneFromInstance(n, r) : typeof r == "object" ? i = this.createSceneFromObject(n, r) : typeof r == "function" && (i = this.createSceneFromFunction(n, r)), n = i.sys.settings.key, this.keys[n] = i, this.scenes.push(i), this._data[n] && (i.sys.settings.data = this._data[n].data, this._data[n].autoStart && (t.autoStart = !0)), (t.autoStart || i.sys.settings.active) && this._start.push(n);
				}
				for (this._pending.length = 0, this._data = {}, this.isBooted = !0, e = 0; e < this._start.length; e++) t = this._start[e], this.start(t);
				this._start.length = 0;
			}
		},
		processQueue: function() {
			var e = this._pending.length, t = this._queue.length;
			if (e !== 0 || t !== 0) {
				var n, r;
				if (e) {
					for (n = 0; n < e; n++) r = this._pending[n], this.add(r.key, r.scene, r.autoStart, r.data);
					for (n = 0; n < this._start.length; n++) r = this._start[n], this.start(r);
					this._start.length = 0, this._pending.length = 0;
				}
				for (n = 0; n < this._queue.length; n++) r = this._queue[n], this[r.op](r.keyA, r.keyB, r.data);
				this._queue.length = 0;
			}
		},
		add: function(e, t, n, r) {
			if (n === void 0 && (n = !1), r === void 0 && (r = {}), this.isProcessing || !this.isBooted) return this._pending.push({
				key: e,
				scene: t,
				autoStart: n,
				data: r
			}), this.isBooted || (this._data[e] = { data: r }), null;
			e = this.getKey(e, t);
			var i;
			return t instanceof u ? i = this.createSceneFromInstance(e, t) : typeof t == "object" ? (t.key = e, i = this.createSceneFromObject(e, t)) : typeof t == "function" && (i = this.createSceneFromFunction(e, t)), i.sys.settings.data = r, e = i.sys.settings.key, this.keys[e] = i, this.scenes.push(i), (n || i.sys.settings.active) && (this._pending.length ? this._start.push(e) : this.start(e)), i;
		},
		remove: function(e) {
			if (this.isProcessing) return this.queueOp("remove", e);
			var t = this.getScene(e);
			if (!t || t.sys.isTransitioning()) return this;
			var n = this.scenes.indexOf(t), r = t.sys.settings.key;
			return n > -1 && (delete this.keys[r], this.scenes.splice(n, 1), this._start.indexOf(r) > -1 && (n = this._start.indexOf(r), this._start.splice(n, 1)), t.sys.destroy()), this;
		},
		bootScene: function(e) {
			var t = e.sys, n = t.settings;
			t.sceneUpdate = l, e.init && (e.init.call(e, n.data), n.status = r.INIT, n.isTransition && t.events.emit(i.TRANSITION_INIT, n.transitionFrom, n.transitionDuration));
			var a;
			t.load && (a = t.load, a.reset()), a && e.preload ? (e.preload.call(e), n.status = r.LOADING, a.once(s.COMPLETE, this.loadComplete, this), a.start()) : this.create(e);
		},
		loadComplete: function(e) {
			this.create(e.scene);
		},
		payloadComplete: function(e) {
			this.bootScene(e.scene);
		},
		update: function(e, t) {
			this.processQueue(), this.isProcessing = !0;
			for (var n = this.scenes.length - 1; n >= 0; n--) {
				var i = this.scenes[n].sys;
				i.settings.status > r.START && i.settings.status <= r.RUNNING && i.step(e, t), i.scenePlugin && i.scenePlugin._target && i.scenePlugin.step(e, t);
			}
		},
		render: function(e) {
			for (var t = 0; t < this.scenes.length; t++) {
				var n = this.scenes[t].sys;
				n.settings.visible && n.settings.status >= r.LOADING && n.settings.status < r.SLEEPING && n.render(e);
			}
			this.isProcessing = !1;
		},
		create: function(e) {
			var t = e.sys, n = t.settings;
			e.create && (n.status = r.CREATING, e.create.call(e, n.data), n.status === r.DESTROYED) || (n.isTransition && t.events.emit(i.TRANSITION_START, n.transitionFrom, n.transitionDuration), e.update && (t.sceneUpdate = e.update), n.status = r.RUNNING, t.events.emit(i.CREATE, e));
		},
		createSceneFromFunction: function(e, t) {
			var n = new t();
			if (n instanceof u) {
				var r = n.sys.settings.key;
				if (r !== "" && (e = r), this.keys.hasOwnProperty(e)) throw Error("Cannot add Scene with duplicate key: " + e);
				return this.createSceneFromInstance(e, n);
			}
			return n.sys = new d(n), n.sys.settings.key = e, n.sys.init(this.game), n;
		},
		createSceneFromInstance: function(e, t) {
			return t.sys.settings.key === "" && (t.sys.settings.key = e), t.sys.init(this.game), t;
		},
		createSceneFromObject: function(e, t) {
			var n = new u(t), r = n.sys.settings.key;
			r === "" ? n.sys.settings.key = e : e = r, n.sys.init(this.game);
			for (var i = [
				"init",
				"preload",
				"create",
				"update",
				"render"
			], a = 0; a < i.length; a++) {
				var s = o(t, i[a], null);
				s && (n[i[a]] = s);
			}
			if (t.hasOwnProperty("extend")) {
				for (var c in t.extend) if (t.extend.hasOwnProperty(c)) {
					var l = t.extend[c];
					c === "data" && n.hasOwnProperty("data") && typeof l == "object" ? n.data.merge(l) : c !== "sys" && (n[c] = l);
				}
			}
			return n;
		},
		getKey: function(e, t) {
			if (e ||= "default", typeof t == "function") return e;
			if (t instanceof u ? e = t.sys.settings.key : typeof t == "object" && t.hasOwnProperty("key") && (e = t.key), this.keys.hasOwnProperty(e)) throw Error("Cannot add Scene with duplicate key: " + e);
			return e;
		},
		getScenes: function(e, t) {
			e === void 0 && (e = !0), t === void 0 && (t = !1);
			for (var n = [], r = this.scenes, i = 0; i < r.length; i++) {
				var a = r[i];
				a && (!e || e && a.sys.isActive()) && n.push(a);
			}
			return t ? n.reverse() : n;
		},
		getScene: function(e) {
			if (typeof e == "string") {
				if (this.keys[e]) return this.keys[e];
			} else for (var t = 0; t < this.scenes.length; t++) if (e === this.scenes[t]) return e;
			return null;
		},
		isActive: function(e) {
			var t = this.getScene(e);
			return t ? t.sys.isActive() : null;
		},
		isPaused: function(e) {
			var t = this.getScene(e);
			return t ? t.sys.isPaused() : null;
		},
		isVisible: function(e) {
			var t = this.getScene(e);
			return t ? t.sys.isVisible() : null;
		},
		isSleeping: function(e) {
			var t = this.getScene(e);
			return t ? t.sys.isSleeping() : null;
		},
		pause: function(e, t) {
			var n = this.getScene(e);
			return n && n.sys.pause(t), this;
		},
		resume: function(e, t) {
			var n = this.getScene(e);
			return n && n.sys.resume(t), this;
		},
		sleep: function(e, t) {
			var n = this.getScene(e);
			return n && !n.sys.isTransitioning() && n.sys.sleep(t), this;
		},
		wake: function(e, t) {
			var n = this.getScene(e);
			return n && n.sys.wake(t), this;
		},
		run: function(e, t) {
			var n = this.getScene(e);
			if (!n) {
				for (var r = 0; r < this._pending.length; r++) if (this._pending[r].key === e) {
					this.queueOp("start", e, t);
					break;
				}
				return this;
			}
			n.sys.isSleeping() ? n.sys.wake(t) : n.sys.isPaused() ? n.sys.resume(t) : this.start(e, t);
		},
		start: function(e, t) {
			if (!this.isBooted) return this._data[e] = {
				autoStart: !0,
				data: t
			}, this;
			var n = this.getScene(e);
			if (!n) return console.warn("Scene key not found: " + e), this;
			var i = n.sys, a = i.settings.status;
			if (a >= r.START && a <= r.CREATING) return this;
			if (a >= r.RUNNING && a <= r.SLEEPING) i.shutdown(), i.sceneUpdate = l, i.start(t);
			else {
				i.sceneUpdate = l, i.start(t);
				var o;
				if (i.load && (o = i.load), o && i.settings.hasOwnProperty("pack") && (o.reset(), o.addPack({ payload: i.settings.pack }))) return i.settings.status = r.LOADING, o.once(s.COMPLETE, this.payloadComplete, this), o.start(), this;
			}
			return this.bootScene(n), this;
		},
		stop: function(e, t) {
			var n = this.getScene(e);
			if (n && !n.sys.isTransitioning() && n.sys.settings.status !== r.SHUTDOWN) {
				var i = n.sys.load;
				i && (i.off(s.COMPLETE, this.loadComplete, this), i.off(s.COMPLETE, this.payloadComplete, this)), n.sys.shutdown(t);
			}
			return this;
		},
		switch: function(e, t, n) {
			var r = this.getScene(e), i = this.getScene(t);
			return r && i && r !== i && (this.sleep(e), this.isSleeping(t) ? this.wake(t, n) : this.start(t, n)), this;
		},
		getAt: function(e) {
			return this.scenes[e];
		},
		getIndex: function(e) {
			var t = this.getScene(e);
			return this.scenes.indexOf(t);
		},
		bringToTop: function(e) {
			if (this.isProcessing) return this.queueOp("bringToTop", e);
			var t = this.getIndex(e), n = this.scenes;
			if (t !== -1 && t < n.length) {
				var r = this.getScene(e);
				n.splice(t, 1), n.push(r);
			}
			return this;
		},
		sendToBack: function(e) {
			if (this.isProcessing) return this.queueOp("sendToBack", e);
			var t = this.getIndex(e);
			if (t !== -1 && t > 0) {
				var n = this.getScene(e);
				this.scenes.splice(t, 1), this.scenes.unshift(n);
			}
			return this;
		},
		moveDown: function(e) {
			if (this.isProcessing) return this.queueOp("moveDown", e);
			var t = this.getIndex(e);
			if (t > 0) {
				var n = t - 1, r = this.getScene(e), i = this.getAt(n);
				this.scenes[t] = i, this.scenes[n] = r;
			}
			return this;
		},
		moveUp: function(e) {
			if (this.isProcessing) return this.queueOp("moveUp", e);
			var t = this.getIndex(e);
			if (t < this.scenes.length - 1) {
				var n = t + 1, r = this.getScene(e), i = this.getAt(n);
				this.scenes[t] = i, this.scenes[n] = r;
			}
			return this;
		},
		moveAbove: function(e, t) {
			if (e === t) return this;
			if (this.isProcessing) return this.queueOp("moveAbove", e, t);
			var n = this.getIndex(e), r = this.getIndex(t);
			if (n !== -1 && r !== -1 && r < n) {
				var i = this.getAt(r);
				this.scenes.splice(r, 1), this.scenes.splice(n + (r > n), 0, i);
			}
			return this;
		},
		moveBelow: function(e, t) {
			if (e === t) return this;
			if (this.isProcessing) return this.queueOp("moveBelow", e, t);
			var n = this.getIndex(e), r = this.getIndex(t);
			if (n !== -1 && r !== -1 && r > n) {
				var i = this.getAt(r);
				this.scenes.splice(r, 1), n === 0 ? this.scenes.unshift(i) : this.scenes.splice(n - (r < n), 0, i);
			}
			return this;
		},
		queueOp: function(e, t, n, r) {
			return this._queue.push({
				op: e,
				keyA: t,
				keyB: n,
				data: r
			}), this;
		},
		swapPosition: function(e, t) {
			if (e === t) return this;
			if (this.isProcessing) return this.queueOp("swapPosition", e, t);
			var n = this.getIndex(e), r = this.getIndex(t);
			if (n !== r && n !== -1 && r !== -1) {
				var i = this.getAt(n);
				this.scenes[n] = this.scenes[r], this.scenes[r] = i;
			}
			return this;
		},
		dump: function() {
			for (var e = [], t = [
				"pending",
				"init",
				"start",
				"loading",
				"creating",
				"running",
				"paused",
				"sleeping",
				"shutdown",
				"destroyed"
			], n = 0; n < this.scenes.length; n++) {
				var i = this.scenes[n].sys, a = i.settings.visible && (i.settings.status === r.RUNNING || i.settings.status === r.PAUSED) ? "[*] " : "[-] ";
				a += i.settings.key + " (" + t[i.settings.status] + ")", e.push(a);
			}
			console.log(e.join("\n"));
		},
		destroy: function() {
			for (var e = 0; e < this.scenes.length; e++) this.scenes[e].sys.destroy();
			this.systemScene.sys.destroy(), this.update = l, this.scenes = [], this._pending = [], this._start = [], this._queue = [], this.game = null, this.systemScene = null;
		}
	});
})), gu = /* @__PURE__ */ e(((e, t) => {
	var n = ft(), i = c(), a = Aa(), o = r(), s = sc();
	t.exports = new i({
		initialize: function(e, t, n, r, i) {
			i === void 0 && (i = !1);
			var c = e.manager.game;
			this.renderer = c.renderer, this.texture = e, this.source = t, this.image = t.compressed ? null : t, this.compressionAlgorithm = t.compressed ? t.format : null, this.resolution = 1, this.width = n || t.naturalWidth || t.videoWidth || t.width || 0, this.height = r || t.naturalHeight || t.videoHeight || t.height || 0, this.scaleMode = o.DEFAULT, this.isCanvas = t instanceof HTMLCanvasElement, this.isVideo = window.hasOwnProperty("HTMLVideoElement") && t instanceof HTMLVideoElement, this.isRenderTexture = t.type === "RenderTexture" || t.type === "DynamicTexture", this.isGLTexture = t instanceof s, this.isPowerOf2 = a(this.width, this.height), this.glTexture = null, this.flipY = i, this.init(c);
		},
		init: function(e) {
			var t = this.renderer;
			if (t) {
				var n = this.source;
				if (t.gl) {
					var r = this.image, i = this.flipY, a = this.width, o = this.height, s = this.scaleMode;
					this.glTexture = this.isCanvas ? t.createCanvasTexture(r, !1, i) : this.isVideo ? t.createVideoTexture(r, !1, i) : this.isRenderTexture ? t.createTextureFromSource(null, a, o, s) : this.isGLTexture ? n : this.compressionAlgorithm ? t.createTextureFromSource(n, void 0, void 0, s) : n instanceof Uint8Array ? t.createUint8ArrayTexture(n, a, o, s) : t.createTextureFromSource(r, a, o, s);
				} else this.isRenderTexture && (this.image = n.canvas);
			}
			e.config.antialias || this.setFilter(1);
		},
		setFilter: function(e) {
			this.renderer && this.renderer.gl && this.renderer.setTextureFilter(this.glTexture, e), this.scaleMode = e;
		},
		setFlipY: function(e) {
			return e === void 0 && (e = !0), e === this.flipY || (this.flipY = e, this.update()), this;
		},
		update: function() {
			var e = this.renderer, t = this.image, n = this.flipY, r = e.gl;
			r && this.isCanvas ? e.updateCanvasTexture(t, this.glTexture, n) : r && this.isVideo && e.updateVideoTexture(t, this.glTexture, n);
		},
		destroy: function() {
			this.glTexture && this.renderer.deleteTexture(this.glTexture), this.isCanvas && n.remove(this.image), this.renderer = null, this.texture = null, this.source = null, this.image = null, this.glTexture = null;
		}
	});
})), _u = /* @__PURE__ */ e(((e, t) => {
	var n = c(), r = zn(), i = gu(), a = "Texture \"%s\" has no frame \"%s\"";
	t.exports = new n({
		initialize: function(e, t, n, r, a) {
			Array.isArray(n) || (n = [n]), this.manager = e, this.key = t, this.source = [], this.dataSource = [], this.frames = {}, this.customData = {}, this.firstFrame = "__BASE", this.frameTotal = 0;
			for (var o = 0; o < n.length; o++) this.source.push(new i(this, n[o], r, a));
		},
		add: function(e, t, n, i, a, o) {
			if (this.has(e)) return null;
			var s = new r(this, e, t, n, i, a, o);
			return this.frames[e] = s, this.firstFrame === "__BASE" && (this.firstFrame = e), this.frameTotal++, s;
		},
		remove: function(e) {
			return this.has(e) ? (this.get(e).destroy(), delete this.frames[e], !0) : !1;
		},
		has: function(e) {
			return this.frames.hasOwnProperty(e);
		},
		get: function(e) {
			e ||= this.firstFrame;
			var t = this.frames[e];
			return t ||= (console.warn(a, this.key, e), this.frames[this.firstFrame]), t;
		},
		getTextureSourceIndex: function(e) {
			for (var t = 0; t < this.source.length; t++) if (this.source[t] === e) return t;
			return -1;
		},
		getFramesFromTextureSource: function(e, t) {
			t === void 0 && (t = !1);
			var n = [];
			for (var r in this.frames) if (r !== "__BASE" || t) {
				var i = this.frames[r];
				i.sourceIndex === e && n.push(i);
			}
			return n;
		},
		getFrameBounds: function(e) {
			e === void 0 && (e = 0);
			for (var t = this.getFramesFromTextureSource(e, !0), n = t[0], r = n.cutX, i = n.cutY, a = n.cutX + n.cutWidth, o = n.cutY + n.cutHeight, s = 1; s < t.length; s++) {
				var c = t[s];
				c.cutX < r && (r = c.cutX), c.cutY < i && (i = c.cutY), c.cutX + c.cutWidth > a && (a = c.cutX + c.cutWidth), c.cutY + c.cutHeight > o && (o = c.cutY + c.cutHeight);
			}
			return {
				x: r,
				y: i,
				width: a - r,
				height: o - i
			};
		},
		getFrameNames: function(e) {
			e === void 0 && (e = !1);
			var t = Object.keys(this.frames);
			if (!e) {
				var n = t.indexOf("__BASE");
				n !== -1 && t.splice(n, 1);
			}
			return t;
		},
		getSourceImage: function(e) {
			(e == null || this.frameTotal === 1) && (e = "__BASE");
			var t = this.frames[e];
			return t ? t.source.image : (console.warn(a, this.key, e), this.frames.__BASE.source.image);
		},
		getDataSourceImage: function(e) {
			(e == null || this.frameTotal === 1) && (e = "__BASE");
			var t = this.frames[e], n;
			return t ? n = t.sourceIndex : (console.warn(a, this.key, e), n = this.frames.__BASE.sourceIndex), this.dataSource[n].image;
		},
		setDataSource: function(e) {
			Array.isArray(e) || (e = [e]);
			for (var t = 0; t < e.length; t++) {
				var n = this.source[t];
				this.dataSource.push(new i(this, e[t], n.width, n.height));
			}
		},
		setFilter: function(e) {
			for (var t = 0; t < this.source.length; t++) this.source[t].setFilter(e);
			for (t = 0; t < this.dataSource.length; t++) this.dataSource[t].setFilter(e);
		},
		destroy: function() {
			var e, t = this.source, n = this.dataSource;
			for (e = 0; e < t.length; e++) t[e] && t[e].destroy();
			for (e = 0; e < n.length; e++) n[e] && n[e].destroy();
			for (var r in this.frames) {
				var i = this.frames[r];
				i && i.destroy();
			}
			this.source = [], this.dataSource = [], this.frames = {}, this.manager.removeKey(this.key), this.manager = null;
		}
	});
})), vu = /* @__PURE__ */ e(((e, t) => {
	var n = c(), r = s(), a = xr(), o = i(), l = Aa(), u = _u();
	t.exports = new n({
		Extends: u,
		initialize: function(e, t, n, r, i) {
			u.call(this, e, t, n, r, i), this.add("__BASE", 0, 0, 0, r, i), this._source = this.frames.__BASE.source, this.canvas = this._source.image, this.context = this.canvas.getContext("2d", { willReadFrequently: !0 }), this.width = r, this.height = i, this.imageData = this.context.getImageData(0, 0, r, i), this.data = null, this.imageData && (this.data = this.imageData.data), this.pixels = null, this.buffer, this.data && (this.imageData.data.buffer ? (this.buffer = this.imageData.data.buffer, this.pixels = new Uint32Array(this.buffer)) : window.ArrayBuffer ? (this.buffer = new ArrayBuffer(this.imageData.data.length), this.pixels = new Uint32Array(this.buffer)) : this.pixels = this.imageData.data);
		},
		update: function() {
			return this.imageData = this.context.getImageData(0, 0, this.width, this.height), this.data = this.imageData.data, this.imageData.data.buffer ? (this.buffer = this.imageData.data.buffer, this.pixels = new Uint32Array(this.buffer)) : window.ArrayBuffer ? (this.buffer = new ArrayBuffer(this.imageData.data.length), this.pixels = new Uint32Array(this.buffer)) : this.pixels = this.imageData.data, this.manager.game.config.renderType === o.WEBGL && this.refresh(), this;
		},
		draw: function(e, t, n, r) {
			return r === void 0 && (r = !0), this.context.drawImage(n, e, t), r && this.update(), this;
		},
		drawFrame: function(e, t, n, r, i) {
			n === void 0 && (n = 0), r === void 0 && (r = 0), i === void 0 && (i = !0);
			var a = this.manager.getFrame(e, t);
			if (a) {
				var o = a.canvasData, s = a.cutWidth, c = a.cutHeight, l = a.source.resolution;
				this.context.drawImage(a.source.image, o.x, o.y, s, c, n, r, s / l, c / l), i && this.update();
			}
			return this;
		},
		setPixel: function(e, t, n, r, i, a) {
			if (a === void 0 && (a = 255), e = Math.abs(Math.floor(e)), t = Math.abs(Math.floor(t)), this.getIndex(e, t) > -1) {
				var o = this.context.getImageData(e, t, 1, 1);
				o.data[0] = n, o.data[1] = r, o.data[2] = i, o.data[3] = a, this.context.putImageData(o, e, t);
			}
			return this;
		},
		putData: function(e, t, n, r, i, a, o) {
			return r === void 0 && (r = 0), i === void 0 && (i = 0), a === void 0 && (a = e.width), o === void 0 && (o = e.height), this.context.putImageData(e, t, n, r, i, a, o), this;
		},
		getData: function(e, t, n, i) {
			return e = r(Math.floor(e), 0, this.width - 1), t = r(Math.floor(t), 0, this.height - 1), n = r(n, 1, this.width - e), i = r(i, 1, this.height - t), this.context.getImageData(e, t, n, i);
		},
		getPixel: function(e, t, n) {
			n ||= new a();
			var r = this.getIndex(e, t);
			if (r > -1) {
				var i = this.data, o = i[r + 0], s = i[r + 1], c = i[r + 2], l = i[r + 3];
				n.setTo(o, s, c, l);
			}
			return n;
		},
		getPixels: function(e, t, n, i) {
			e === void 0 && (e = 0), t === void 0 && (t = 0), n === void 0 && (n = this.width), i === void 0 && (i = n), e = Math.abs(Math.round(e)), t = Math.abs(Math.round(t));
			for (var o = r(e, 0, this.width), s = r(e + n, 0, this.width), c = r(t, 0, this.height), l = r(t + i, 0, this.height), u = new a(), d = [], f = c; f < l; f++) {
				for (var p = [], m = o; m < s; m++) u = this.getPixel(m, f, u), p.push({
					x: m,
					y: f,
					color: u.color,
					alpha: u.alphaGL
				});
				d.push(p);
			}
			return d;
		},
		getIndex: function(e, t) {
			return e = Math.abs(Math.round(e)), t = Math.abs(Math.round(t)), e < this.width && t < this.height ? (e + t * this.width) * 4 : -1;
		},
		refresh: function() {
			return this._source.update(), this;
		},
		getCanvas: function() {
			return this.canvas;
		},
		getContext: function() {
			return this.context;
		},
		clear: function(e, t, n, r, i) {
			return e === void 0 && (e = 0), t === void 0 && (t = 0), n === void 0 && (n = this.width), r === void 0 && (r = this.height), i === void 0 && (i = !0), this.context.clearRect(e, t, n, r), i && this.update(), this;
		},
		setSize: function(e, t) {
			return t === void 0 && (t = e), (e !== this.width || t !== this.height) && (this.canvas.width = e, this.canvas.height = t, this._source.width = e, this._source.height = t, this._source.isPowerOf2 = l(e, t), this.frames.__BASE.setSize(e, t, 0, 0), this.width = e, this.height = t, this.refresh()), this;
		},
		destroy: function() {
			u.prototype.destroy.call(this), this._source = null, this.canvas = null, this.context = null, this.imageData = null, this.data = null, this.pixels = null, this.buffer = null;
		}
	});
})), yu = /* @__PURE__ */ e(((e, t) => {
	var r = n(), a = ki(), o = ft(), s = c(), l = i(), u = zn(), d = V(), f = _o(), p = Ro(), m = _u(), h = Z();
	t.exports = new s({
		Extends: m,
		initialize: function(e, t, n, r, i) {
			n === void 0 && (n = 256), r === void 0 && (r = 256), i === void 0 && (i = !0), this.type = "DynamicTexture";
			var s = e.game.renderer, c = s && s.type === l.CANVAS, u = c ? o.create2D(this, n, r) : [this];
			m.call(this, e, t, u, n, r), this.add("__BASE", 0, 0, 0, n, r), this.renderer = s, this.width = -1, this.height = -1, this.isDrawing = !1, this.canvas = c ? u : null, this.context = c ? u.getContext("2d", { willReadFrequently: !0 }) : null, this.dirty = !1, this.isSpriteTexture = !0, this._eraseMode = !1, this.camera = new a(0, 0, n, r).setScene(e.game.scene.systemScene, !1), this.renderTarget = c ? null : new p(s, n, r, 1, 0, !1, !1, !0, !1), this.pipeline = c ? null : s.pipelines.get(f.SINGLE_PIPELINE), this.setSize(n, r, i);
		},
		setSize: function(e, t, n) {
			t === void 0 && (t = e), n === void 0 && (n = !0), n && (e = Math.floor(e), t = Math.floor(t), e % 2 != 0 && e++, t % 2 != 0 && t++);
			var r = this.get(), i = r.source;
			if (e !== this.width || t !== this.height) {
				this.canvas && (this.canvas.width = e, this.canvas.height = t);
				var a = this.renderTarget;
				a && (a.willResize(e, t) && a.resize(e, t), a.texture !== i.glTexture && this.renderer.deleteTexture(i.glTexture), this.setFromRenderTarget()), this.camera.setSize(e, t), i.width = e, i.height = t, r.setSize(e, t), this.width = e, this.height = t;
			} else {
				var o = this.getSourceImage();
				r.cutX + e > o.width && (e = o.width - r.cutX), r.cutY + t > o.height && (t = o.height - r.cutY), r.setSize(e, t, r.cutX, r.cutY);
			}
			return this;
		},
		setFromRenderTarget: function() {
			var e = this.get().source, t = this.renderTarget;
			return e.isRenderTexture = !0, e.isGLTexture = !0, e.glTexture = t.texture, this;
		},
		setIsSpriteTexture: function(e) {
			return this.isSpriteTexture = e, this;
		},
		fill: function(e, t, n, r, i, a) {
			var o = this.camera, s = this.renderer;
			t === void 0 && (t = 1), n === void 0 && (n = 0), r === void 0 && (r = 0), i === void 0 && (i = this.width), a === void 0 && (a = this.height);
			var c = e >> 16 & 255, l = e >> 8 & 255, u = e & 255, d = this.renderTarget;
			if (o.preRender(), d) {
				d.bind(!0);
				var f = this.pipeline.manager.set(this.pipeline), p = s.width / d.width, m = s.height / d.height, g = d.height - (r + a);
				f.drawFillRect(n * p, g * m, i * p, a * m, h.getTintFromFloats(u / 255, l / 255, c / 255, 1), t), d.unbind(!0);
			} else {
				var _ = this.context;
				s.setContext(_), _.globalCompositeOperation = "source-over", _.fillStyle = "rgba(" + c + "," + l + "," + u + "," + t + ")", _.fillRect(n, r, i, a), s.setContext();
			}
			return this.dirty = !0, this;
		},
		clear: function(e, t, n, r) {
			if (this.dirty) {
				var i = this.context, a = this.renderTarget;
				a ? a.clear(e, t, n, r) : i && (e !== void 0 && t !== void 0 && n !== void 0 && r !== void 0 ? i.clearRect(e, t, n, r) : (i.save(), i.setTransform(1, 0, 0, 1, 0, 0), i.clearRect(0, 0, this.width, this.height), i.restore())), this.dirty = !1;
			}
			return this;
		},
		stamp: function(e, t, n, r, i) {
			n === void 0 && (n = 0), r === void 0 && (r = 0);
			var a = d(i, "alpha", 1), o = d(i, "tint", 16777215), s = d(i, "angle", 0), c = d(i, "rotation", 0), l = d(i, "scale", 1), u = d(i, "scaleX", l), f = d(i, "scaleY", l), p = d(i, "originX", .5), m = d(i, "originY", .5), h = d(i, "blendMode", 0), g = d(i, "erase", !1), _ = d(i, "skipBatch", !1), v = this.manager.resetStamp(a, o);
			return v.setAngle(0), s === 0 ? c !== 0 && v.setRotation(c) : v.setAngle(s), v.setScale(u, f), v.setTexture(e, t), v.setOrigin(p, m), v.setBlendMode(h), g && (this._eraseMode = !0), _ ? this.batchGameObject(v, n, r) : this.draw(v, n, r), g && (this._eraseMode = !1), this;
		},
		erase: function(e, t, n) {
			return this._eraseMode = !0, this.draw(e, t, n), this._eraseMode = !1, this;
		},
		draw: function(e, t, n, r, i) {
			return this.beginDraw(), this.batchDraw(e, t, n, r, i), this.endDraw(), this;
		},
		drawFrame: function(e, t, n, r, i, a) {
			return this.beginDraw(), this.batchDrawFrame(e, t, n, r, i, a), this.endDraw(), this;
		},
		repeat: function(e, t, n, r, i, a, o, s, c) {
			if (n === void 0 && (n = 0), r === void 0 && (r = 0), i === void 0 && (i = this.width), a === void 0 && (a = this.height), o === void 0 && (o = 1), s === void 0 && (s = 16777215), c === void 0 && (c = !1), t = e instanceof u ? e : this.manager.getFrame(e, t), !t) return this;
			var l = this.manager.resetStamp(o, s);
			l.setFrame(t), l.setOrigin(0);
			var d = t.width, f = t.height;
			i = Math.floor(i), a = Math.floor(a);
			var p = Math.ceil(i / d), m = Math.ceil(a / f), h = p * d - i, g = m * f - a;
			h > 0 && (h = d - h), g > 0 && (g = f - g), n < 0 && (p += Math.ceil(Math.abs(n) / d)), r < 0 && (m += Math.ceil(Math.abs(r) / f));
			var _ = n, v = r, y = !1, b = this.manager.stampCrop.setTo(0, 0, d, f);
			c || this.beginDraw();
			for (var x = 0; x < m; x++) if (v + f < 0) v += f;
			else {
				for (var S = 0; S < p; S++) y = !1, _ + d < 0 || (_ < 0 && (y = !0, b.width = d + _, b.x = d - b.width), v < 0 && (y = !0, b.height = f + v, b.y = f - b.height), h > 0 && S === p - 1 && (y = !0, b.width = h), g > 0 && x === m - 1 && (y = !0, b.height = g), y && l.setCrop(b), this.batchGameObject(l, _, v), l.isCropped = !1, b.setTo(0, 0, d, f)), _ += d;
				_ = n, v += f;
			}
			return c || this.endDraw(), this;
		},
		beginDraw: function() {
			if (!this.isDrawing) {
				var e = this.camera, t = this.renderer, n = this.renderTarget;
				e.preRender(), n ? t.beginCapture(n.width, n.height) : t.setContext(this.context), this.isDrawing = !0;
			}
			return this;
		},
		batchDraw: function(e, t, n, r, i) {
			return Array.isArray(e) || (e = [e]), this.batchList(e, t, n, r, i), this;
		},
		batchDrawFrame: function(e, t, n, r, i, a) {
			n === void 0 && (n = 0), r === void 0 && (r = 0), i === void 0 && (i = 1), a === void 0 && (a = 16777215);
			var o = this.manager.getFrame(e, t);
			return o && (this.renderTarget ? this.pipeline.batchTextureFrame(o, n, r, a, i, this.camera.matrix, null) : this.batchTextureFrame(o, n, r, i, a)), this;
		},
		endDraw: function(e) {
			if (e === void 0 && (e = this._eraseMode), this.isDrawing) {
				var t = this.renderer, n = this.renderTarget;
				if (n) {
					var r = t.endCapture();
					t.pipelines.setUtility().blitFrame(r, n, 1, !1, !1, e, this.isSpriteTexture), t.resetScissor(), t.resetViewport();
				} else t.setContext();
				this.dirty = !0, this.isDrawing = !1;
			}
			return this;
		},
		batchList: function(e, t, n, r, i) {
			var a = e.length;
			if (a !== 0) for (var o = 0; o < a; o++) {
				var s = e[o];
				s && s !== this && (s.renderWebGL || s.renderCanvas ? this.batchGameObject(s, t, n) : s.isParent || s.list ? this.batchGroup(s.getChildren(), t, n) : typeof s == "string" ? this.batchTextureFrameKey(s, null, t, n, r, i) : s instanceof u ? this.batchTextureFrame(s, t, n, r, i) : Array.isArray(s) && this.batchList(s, t, n, r, i));
			}
		},
		batchGroup: function(e, t, n) {
			t === void 0 && (t = 0), n === void 0 && (n = 0);
			for (var r = 0; r < e.length; r++) {
				var i = e[r];
				i.willRender(this.camera) && this.batchGameObject(i, i.x + t, i.y + n);
			}
		},
		batchGameObject: function(e, t, n) {
			t === void 0 && (t = e.x), n === void 0 && (n = e.y);
			var i = e.x, a = e.y, o = this.camera, s = this.renderer, c = this._eraseMode, l = e.mask;
			if (e.setPosition(t, n), this.canvas) {
				if (c) {
					var u = e.blendMode;
					e.blendMode = r.ERASE;
				}
				l && l.preRenderCanvas(s, e, o), e.renderCanvas(s, e, o, null), l && l.postRenderCanvas(s, e, o), c && (e.blendMode = u);
			} else s && (l && l.preRenderWebGL(s, e, o), c || s.setBlendMode(e.blendMode), e.renderWebGL(s, e, o), l && l.postRenderWebGL(s, o, this.renderTarget));
			e.setPosition(i, a);
		},
		batchTextureFrameKey: function(e, t, n, r, i, a) {
			var o = this.manager.getFrame(e, t);
			o && this.batchTextureFrame(o, n, r, i, a);
		},
		batchTextureFrame: function(e, t, n, r, i) {
			t === void 0 && (t = 0), n === void 0 && (n = 0), r === void 0 && (r = 1), i === void 0 && (i = 16777215);
			var a = this.camera.matrix;
			if (this.renderTarget) this.pipeline.batchTextureFrame(e, t, n, i, r, a, null);
			else {
				var o = this.context, s = e.canvasData, c = e.source.image;
				o.save(), o.globalCompositeOperation = this._eraseMode ? "destination-out" : "source-over", o.globalAlpha = r, a.setToContext(o), s.width > 0 && s.height > 0 && o.drawImage(c, s.x, s.y, s.width, s.height, t, n, s.width, s.height), o.restore();
			}
		},
		snapshotArea: function(e, t, n, r, i, a, o) {
			return this.renderTarget ? this.renderer.snapshotFramebuffer(this.renderTarget.framebuffer, this.width, this.height, i, !1, e, t, n, r, a, o) : this.renderer.snapshotCanvas(this.canvas, i, !1, e, t, n, r, a, o), this;
		},
		snapshot: function(e, t, n) {
			return this.snapshotArea(0, 0, this.width, this.height, e, t, n);
		},
		snapshotPixel: function(e, t, n) {
			return this.snapshotArea(e, t, 1, 1, n, "pixel");
		},
		getWebGLTexture: function() {
			if (this.renderTarget) return this.renderTarget.texture;
		},
		renderWebGL: function(e, t, n, r) {
			var i = this.manager.resetStamp();
			i.setTexture(this), i.setOrigin(0), i.renderWebGL(e, i, n, r);
		},
		renderCanvas: function() {},
		destroy: function() {
			var e = this.manager.stamp;
			e && e.texture === this && this.manager.resetStamp(), m.prototype.destroy.call(this), o.remove(this.canvas), this.renderTarget && this.renderTarget.destroy(), this.camera.destroy(), this.canvas = null, this.context = null, this.renderer = null;
		}
	});
})), bu = /* @__PURE__ */ e(((e, t) => {
	t.exports = {
		0: "#000",
		1: "#9D9D9D",
		2: "#FFF",
		3: "#BE2633",
		4: "#E06F8B",
		5: "#493C2B",
		6: "#A46422",
		7: "#EB8931",
		8: "#F7E26B",
		9: "#2F484E",
		A: "#44891A",
		B: "#A3CE27",
		C: "#1B2632",
		D: "#005784",
		E: "#31A2F2",
		F: "#B2DCEF"
	};
})), xu = /* @__PURE__ */ e(((e, t) => {
	var n = bu(), r = ft(), i = C();
	t.exports = function(e) {
		var t = i(e, "data", []), a = i(e, "canvas", null), o = i(e, "palette", n), s = i(e, "pixelWidth", 1), c = i(e, "pixelHeight", s), l = i(e, "resizeCanvas", !0), u = i(e, "clearCanvas", !0), d = i(e, "preRender", null), f = i(e, "postRender", null), p = Math.floor(Math.abs(t[0].length * s)), m = Math.floor(Math.abs(t.length * c));
		a || (a = r.create2D(this, p, m), l = !1, u = !1), l && (a.width = p, a.height = m);
		var h = a.getContext("2d", { willReadFrequently: !0 });
		u && h.clearRect(0, 0, p, m), d && d(a, h);
		for (var g = 0; g < t.length; g++) for (var _ = t[g], v = 0; v < _.length; v++) {
			var y = _[v];
			y !== "." && y !== " " && (h.fillStyle = o[y], h.fillRect(v * s, g * c, s, c));
		}
		return f && f(a, h), a;
	};
})), Su = /* @__PURE__ */ e(((e, t) => {
	t.exports = "addedtoscene";
})), Cu = /* @__PURE__ */ e(((e, t) => {
	t.exports = "destroy";
})), wu = /* @__PURE__ */ e(((e, t) => {
	t.exports = "removedfromscene";
})), Tu = /* @__PURE__ */ e(((e, t) => {
	t.exports = "complete";
})), Eu = /* @__PURE__ */ e(((e, t) => {
	t.exports = "created";
})), Du = /* @__PURE__ */ e(((e, t) => {
	t.exports = "error";
})), Ou = /* @__PURE__ */ e(((e, t) => {
	t.exports = "locked";
})), ku = /* @__PURE__ */ e(((e, t) => {
	t.exports = "loop";
})), Au = /* @__PURE__ */ e(((e, t) => {
	t.exports = "metadata";
})), ju = /* @__PURE__ */ e(((e, t) => {
	t.exports = "play";
})), Mu = /* @__PURE__ */ e(((e, t) => {
	t.exports = "playing";
})), Nu = /* @__PURE__ */ e(((e, t) => {
	t.exports = "seeked";
})), Pu = /* @__PURE__ */ e(((e, t) => {
	t.exports = "seeking";
})), Fu = /* @__PURE__ */ e(((e, t) => {
	t.exports = "stalled";
})), Iu = /* @__PURE__ */ e(((e, t) => {
	t.exports = "stop";
})), Lu = /* @__PURE__ */ e(((e, t) => {
	t.exports = "textureready";
})), Ru = /* @__PURE__ */ e(((e, t) => {
	t.exports = "unlocked";
})), zu = /* @__PURE__ */ e(((e, t) => {
	t.exports = "unsupported";
})), Bu = /* @__PURE__ */ e(((e, t) => {
	t.exports = {
		ADDED_TO_SCENE: Su(),
		DESTROY: Cu(),
		REMOVED_FROM_SCENE: wu(),
		VIDEO_COMPLETE: Tu(),
		VIDEO_CREATED: Eu(),
		VIDEO_ERROR: Du(),
		VIDEO_LOCKED: Ou(),
		VIDEO_LOOP: ku(),
		VIDEO_METADATA: Au(),
		VIDEO_PLAY: ju(),
		VIDEO_PLAYING: Mu(),
		VIDEO_SEEKED: Nu(),
		VIDEO_SEEKING: Pu(),
		VIDEO_STALLED: Fu(),
		VIDEO_STOP: Iu(),
		VIDEO_TEXTURE: Lu(),
		VIDEO_UNLOCKED: Ru(),
		VIDEO_UNSUPPORTED: zu()
	};
})), Vu = /* @__PURE__ */ e(((e, t) => {
	var n = c(), r = Un(), i = wc(), a = D(), o = Bu(), s = J(), l = new n({
		Extends: a,
		initialize: function(e, t) {
			a.call(this), this.scene = e, this.displayList = null, this.type = t, this.state = 0, this.parentContainer = null, this.name = "", this.active = !0, this.tabIndex = -1, this.data = null, this.renderFlags = 15, this.cameraFilter = 0, this.input = null, this.body = null, this.ignoreDestroy = !1, this.on(o.ADDED_TO_SCENE, this.addedToScene, this), this.on(o.REMOVED_FROM_SCENE, this.removedFromScene, this), e.sys.queueDepthSort();
		},
		setActive: function(e) {
			return this.active = e, this;
		},
		setName: function(e) {
			return this.name = e, this;
		},
		setState: function(e) {
			return this.state = e, this;
		},
		setDataEnabled: function() {
			return this.data ||= new i(this), this;
		},
		setData: function(e, t) {
			return this.data ||= new i(this), this.data.set(e, t), this;
		},
		incData: function(e, t) {
			return this.data ||= new i(this), this.data.inc(e, t), this;
		},
		toggleData: function(e) {
			return this.data ||= new i(this), this.data.toggle(e), this;
		},
		getData: function(e) {
			return this.data ||= new i(this), this.data.get(e);
		},
		setInteractive: function(e, t, n) {
			return this.scene.sys.input.enable(this, e, t, n), this;
		},
		disableInteractive: function(e) {
			return e === void 0 && (e = !1), this.scene.sys.input.disable(this, e), this;
		},
		removeInteractive: function(e) {
			return e === void 0 && (e = !1), this.scene.sys.input.clear(this), e && this.scene.sys.input.resetCursor(), this.input = void 0, this;
		},
		addedToScene: function() {},
		removedFromScene: function() {},
		update: function() {},
		toJSON: function() {
			return r(this);
		},
		willRender: function(e) {
			return !(this.displayList && this.displayList.active && !this.displayList.willRender(e) || l.RENDER_MASK !== this.renderFlags || this.cameraFilter !== 0 && this.cameraFilter & e.id);
		},
		getIndexList: function() {
			for (var e = this, t = this.parentContainer, n = []; t && (n.unshift(t.getIndex(e)), e = t, t.parentContainer);) t = t.parentContainer;
			return this.displayList ? n.unshift(this.displayList.getIndex(e)) : n.unshift(this.scene.sys.displayList.getIndex(e)), n;
		},
		addToDisplayList: function(e) {
			return e === void 0 && (e = this.scene.sys.displayList), this.displayList && this.displayList !== e && this.removeFromDisplayList(), e.exists(this) || (this.displayList = e, e.add(this, !0), e.queueDepthSort(), this.emit(o.ADDED_TO_SCENE, this, this.scene), e.events.emit(s.ADDED_TO_SCENE, this, this.scene)), this;
		},
		addToUpdateList: function() {
			return this.scene && this.preUpdate && this.scene.sys.updateList.add(this), this;
		},
		removeFromDisplayList: function() {
			var e = this.displayList || this.scene.sys.displayList;
			return e && e.exists(this) && (e.remove(this, !0), e.queueDepthSort(), this.displayList = null, this.emit(o.REMOVED_FROM_SCENE, this, this.scene), e.events.emit(s.REMOVED_FROM_SCENE, this, this.scene)), this;
		},
		removeFromUpdateList: function() {
			return this.scene && this.preUpdate && this.scene.sys.updateList.remove(this), this;
		},
		getDisplayList: function() {
			var e = null;
			return this.parentContainer ? e = this.parentContainer.list : this.displayList && (e = this.displayList.list), e;
		},
		destroy: function(e) {
			this.scene && !this.ignoreDestroy && (e === void 0 && (e = !1), this.preDestroy && this.preDestroy.call(this), this.emit(o.DESTROY, this, e), this.removeAllListeners(), this.postPipelines && this.resetPostPipeline(!0), this.removeFromDisplayList(), this.removeFromUpdateList(), this.input &&= (this.scene.sys.input.clear(this), void 0), this.data &&= (this.data.destroy(), void 0), this.body &&= (this.body.destroy(), void 0), this.preFX &&= (this.preFX.destroy(), void 0), this.postFX &&= (this.postFX.destroy(), void 0), this.active = !1, this.visible = !1, this.scene = void 0, this.parentContainer = void 0);
		}
	});
	l.RENDER_MASK = 15, t.exports = l;
})), Hu = /* @__PURE__ */ e(((e, t) => {
	t.exports = function(e, t, n, r) {
		n.addToRenderList(t), this.pipeline.batchSprite(t, n, r);
	};
})), Uu = /* @__PURE__ */ e(((e, t) => {
	t.exports = function(e, t, n, r) {
		n.addToRenderList(t), e.batchSprite(t, t.frame, n, r);
	};
})), Wu = /* @__PURE__ */ e(((e, t) => {
	var n = X(), r = n, i = n;
	r = Hu(), i = Uu(), t.exports = {
		renderWebGL: r,
		renderCanvas: i
	};
})), Gu = /* @__PURE__ */ e(((e, t) => {
	var n = c(), r = Zn(), i = Vu(), a = Wu();
	t.exports = new n({
		Extends: i,
		Mixins: [
			r.Alpha,
			r.BlendMode,
			r.Depth,
			r.Flip,
			r.GetBounds,
			r.Mask,
			r.Origin,
			r.Pipeline,
			r.PostPipeline,
			r.ScrollFactor,
			r.Size,
			r.TextureCrop,
			r.Tint,
			r.Transform,
			r.Visible,
			a
		],
		initialize: function(e, t, n, r, a) {
			i.call(this, e, "Image"), this._crop = this.resetCropObject(), this.setTexture(r, a), this.setPosition(t, n), this.setSizeToFrame(), this.setOriginFromFrame(), this.initPipeline(), this.initPostPipeline(!0);
		}
	});
})), Ku = /* @__PURE__ */ e(((e, t) => {
	t.exports = function(e, t, n) {
		if (!n.getElementsByTagName("TextureAtlas")) console.warn("Invalid Texture Atlas XML given");
		else {
			var r = e.source[t];
			e.add("__BASE", t, 0, 0, r.width, r.height);
			for (var i = n.getElementsByTagName("SubTexture"), a, o = 0; o < i.length; o++) {
				var s = i[o].attributes, c = s.name.value, l = parseInt(s.x.value, 10), u = parseInt(s.y.value, 10), d = parseInt(s.width.value, 10), f = parseInt(s.height.value, 10);
				if (a = e.add(c, t, l, u, d, f), s.frameX) {
					var p = Math.abs(parseInt(s.frameX.value, 10)), m = Math.abs(parseInt(s.frameY.value, 10)), h = parseInt(s.frameWidth.value, 10), g = parseInt(s.frameHeight.value, 10);
					a.setTrim(d, f, p, m, h, g);
				}
			}
			return e;
		}
	};
})), qu = /* @__PURE__ */ e(((e, t) => {
	t.exports = function(e, t) {
		var n = e.source[t];
		return e.add("__BASE", t, 0, 0, n.width, n.height), e;
	};
})), Ju = /* @__PURE__ */ e(((e, t) => {
	t.exports = function(e, t) {
		var n = e.source[t];
		return e.add("__BASE", t, 0, 0, n.width, n.height), e;
	};
})), Yu = /* @__PURE__ */ e(((e, t) => {
	var n = lu();
	t.exports = function(e, t, r) {
		if (!r.frames && !r.textures) console.warn("Invalid Texture Atlas JSON Array");
		else {
			var i = e.source[t];
			e.add("__BASE", t, 0, 0, i.width, i.height);
			for (var a = Array.isArray(r.textures) ? r.textures[t].frames : r.frames, o, s = 0; s < a.length; s++) {
				var c = a[s];
				if (o = e.add(c.filename, t, c.frame.x, c.frame.y, c.frame.w, c.frame.h), !o) console.warn("Invalid atlas json, frame already exists: " + c.filename);
				else {
					c.trimmed && o.setTrim(c.sourceSize.w, c.sourceSize.h, c.spriteSourceSize.x, c.spriteSourceSize.y, c.spriteSourceSize.w, c.spriteSourceSize.h), c.rotated && (o.rotated = !0, o.updateUVsInverted());
					var l = c.anchor || c.pivot;
					l && (o.customPivot = !0, o.pivotX = l.x, o.pivotY = l.y), c.scale9Borders && o.setScale9(c.scale9Borders.x, c.scale9Borders.y, c.scale9Borders.w, c.scale9Borders.h), o.customData = n(c);
				}
			}
			for (var u in r) u !== "frames" && (Array.isArray(r[u]) ? e.customData[u] = r[u].slice(0) : e.customData[u] = r[u]);
			return e;
		}
	};
})), Xu = /* @__PURE__ */ e(((e, t) => {
	var n = lu();
	t.exports = function(e, t, r) {
		if (!r.frames) console.warn("Invalid Texture Atlas JSON Hash given, missing 'frames' Object");
		else {
			var i = e.source[t];
			e.add("__BASE", t, 0, 0, i.width, i.height);
			var a = r.frames, o;
			for (var s in a) if (a.hasOwnProperty(s)) {
				var c = a[s];
				if (o = e.add(s, t, c.frame.x, c.frame.y, c.frame.w, c.frame.h), !o) console.warn("Invalid atlas json, frame already exists: " + s);
				else {
					c.trimmed && o.setTrim(c.sourceSize.w, c.sourceSize.h, c.spriteSourceSize.x, c.spriteSourceSize.y, c.spriteSourceSize.w, c.spriteSourceSize.h), c.rotated && (o.rotated = !0, o.updateUVsInverted());
					var l = c.anchor || c.pivot;
					l && (o.customPivot = !0, o.pivotX = l.x, o.pivotY = l.y), c.scale9Borders && o.setScale9(c.scale9Borders.x, c.scale9Borders.y, c.scale9Borders.w, c.scale9Borders.h), o.customData = n(c);
				}
			}
			for (var u in r) u !== "frames" && (Array.isArray(r[u]) ? e.customData[u] = r[u].slice(0) : e.customData[u] = r[u]);
			return e;
		}
	};
})), Zu = /* @__PURE__ */ e(((e, t) => {
	t.exports = function(e) {
		var t = [
			171,
			75,
			84,
			88,
			32,
			49,
			49,
			187,
			13,
			10,
			26,
			10
		], n, r = new Uint8Array(e, 0, 12);
		for (n = 0; n < r.length; n++) if (r[n] !== t[n]) {
			console.warn("KTXParser - Invalid file format");
			return;
		}
		var i = Uint32Array.BYTES_PER_ELEMENT, a = new DataView(e, 12, 13 * i), o = a.getUint32(0, !0) === 67305985;
		if (a.getUint32(1 * i, o) !== 0) console.warn("KTXParser - Only compressed formats supported");
		else {
			var s = a.getUint32(4 * i, o), c = a.getUint32(6 * i, o), l = a.getUint32(7 * i, o), u = Math.max(1, a.getUint32(11 * i, o)), d = a.getUint32(12 * i, o), f = Array(u), p = 64 + d, m = c, h = l;
			for (n = 0; n < u; n++) {
				var g = new Int32Array(e, p, 1)[0];
				p += 4, f[n] = {
					data: new Uint8Array(e, p, g),
					width: m,
					height: h
				}, m = Math.max(1, m >> 1), h = Math.max(1, h >> 1), p += g;
			}
			return {
				mipmaps: f,
				width: c,
				height: l,
				internalFormat: s,
				compressed: !0,
				generateMipmap: !1
			};
		}
	};
})), Qu = /* @__PURE__ */ e(((e, t) => {
	function n(e, t, n, r, i, a, o) {
		return o === void 0 && (o = 16), Math.floor((e + n) / i) * Math.floor((t + r) / a) * o;
	}
	function r(e, t) {
		return e = Math.max(e, 16), t = Math.max(t, 8), e * t / 4;
	}
	function i(e, t) {
		return e = Math.max(e, 8), t = Math.max(t, 8), e * t / 2;
	}
	function a(e, t) {
		return Math.ceil(e / 4) * Math.ceil(t / 4) * 16;
	}
	function o(e, t) {
		return n(e, t, 3, 3, 4, 4, 8);
	}
	function s(e, t) {
		return n(e, t, 3, 3, 4, 4);
	}
	function c(e, t) {
		return n(e, t, 4, 3, 5, 4);
	}
	function l(e, t) {
		return n(e, t, 4, 4, 5, 5);
	}
	function u(e, t) {
		return n(e, t, 5, 4, 6, 5);
	}
	function d(e, t) {
		return n(e, t, 5, 5, 6, 6);
	}
	function f(e, t) {
		return n(e, t, 7, 4, 8, 5);
	}
	function p(e, t) {
		return n(e, t, 7, 5, 8, 6);
	}
	function m(e, t) {
		return n(e, t, 7, 7, 8, 8);
	}
	function h(e, t) {
		return n(e, t, 9, 4, 10, 5);
	}
	function g(e, t) {
		return n(e, t, 9, 5, 10, 6);
	}
	function _(e, t) {
		return n(e, t, 9, 7, 10, 8);
	}
	function v(e, t) {
		return n(e, t, 9, 9, 10, 10);
	}
	function y(e, t) {
		return n(e, t, 11, 9, 12, 10);
	}
	function b(e, t) {
		return n(e, t, 11, 11, 12, 12);
	}
	var x = {
		0: {
			sizeFunc: r,
			glFormat: [35841]
		},
		1: {
			sizeFunc: r,
			glFormat: [35843]
		},
		2: {
			sizeFunc: i,
			glFormat: [35840]
		},
		3: {
			sizeFunc: i,
			glFormat: [35842]
		},
		6: {
			sizeFunc: o,
			glFormat: [36196]
		},
		7: {
			sizeFunc: o,
			glFormat: [33776, 35916]
		},
		8: {
			sizeFunc: s,
			glFormat: [33777, 35917]
		},
		9: {
			sizeFunc: s,
			glFormat: [33778, 35918]
		},
		11: {
			sizeFunc: s,
			glFormat: [33779, 35919]
		},
		14: {
			sizeFunc: a,
			glFormat: [36494, 36495]
		},
		15: {
			sizeFunc: a,
			glFormat: [36492, 36493]
		},
		22: {
			sizeFunc: o,
			glFormat: [37492, 37493]
		},
		23: {
			sizeFunc: s,
			glFormat: [37496, 37497]
		},
		24: {
			sizeFunc: o,
			glFormat: [37494, 37495]
		},
		25: {
			sizeFunc: o,
			glFormat: [37488]
		},
		26: {
			sizeFunc: s,
			glFormat: [37490]
		},
		27: {
			sizeFunc: s,
			glFormat: [37808, 37840]
		},
		28: {
			sizeFunc: c,
			glFormat: [37809, 37841]
		},
		29: {
			sizeFunc: l,
			glFormat: [37810, 37842]
		},
		30: {
			sizeFunc: u,
			glFormat: [37811, 37843]
		},
		31: {
			sizeFunc: d,
			glFormat: [37812, 37844]
		},
		32: {
			sizeFunc: f,
			glFormat: [37813, 37845]
		},
		33: {
			sizeFunc: p,
			glFormat: [37814, 37846]
		},
		34: {
			sizeFunc: m,
			glFormat: [37815, 37847]
		},
		35: {
			sizeFunc: h,
			glFormat: [37816, 37848]
		},
		36: {
			sizeFunc: g,
			glFormat: [37817, 37849]
		},
		37: {
			sizeFunc: _,
			glFormat: [37818, 37850]
		},
		38: {
			sizeFunc: v,
			glFormat: [37819, 37851]
		},
		39: {
			sizeFunc: y,
			glFormat: [37820, 37852]
		},
		40: {
			sizeFunc: b,
			glFormat: [37821, 37853]
		}
	};
	t.exports = function(e) {
		for (var t = new Uint32Array(e, 0, 13), n = t[0] === 55727696 ? t[2] : t[3], r = t[4], i = x[n].glFormat[r], a = x[n].sizeFunc, o = t[11], s = t[7], c = t[6], l = 52 + t[12], u = new Uint8Array(e, l), d = Array(o), f = 0, p = s, m = c, h = 0; h < o; h++) {
			var g = a(p, m);
			d[h] = {
				data: new Uint8Array(u.buffer, u.byteOffset + f, g),
				width: p,
				height: m
			}, p = Math.max(1, p >> 1), m = Math.max(1, m >> 1), f += g;
		}
		return {
			mipmaps: d,
			width: s,
			height: c,
			internalFormat: i,
			compressed: !0,
			generateMipmap: !1
		};
	};
})), $u = /* @__PURE__ */ e(((e, t) => {
	var n = V();
	t.exports = function(e, t, r, i, a, o, s) {
		var c = n(s, "frameWidth", null), l = n(s, "frameHeight", c);
		if (c === null) throw Error("TextureManager.SpriteSheet: Invalid frameWidth given.");
		var u = e.source[t];
		e.add("__BASE", t, 0, 0, u.width, u.height);
		var d = n(s, "startFrame", 0), f = n(s, "endFrame", -1), p = n(s, "margin", 0), m = n(s, "spacing", 0), h = Math.floor((a - p + m) / (c + m)) * Math.floor((o - p + m) / (l + m));
		h === 0 && console.warn("SpriteSheet frame dimensions will result in zero frames for texture:", e.key), (d > h || d < -h) && (d = 0), d < 0 && (d = h + d), (f === -1 || f > h || f < d) && (f = h);
		for (var g = p, _ = p, v = 0, y = 0, b = 0, x = 0; x < h; x++) {
			v = 0, y = 0;
			var S = g + c, C = _ + l;
			S > a && (v = S - a), C > o && (y = C - o), x >= d && x <= f && (e.add(b, t, r + g, i + _, c - v, l - y), b++), g += c + m, g + c > a && (g = p, _ += l + m);
		}
		return e;
	};
})), ed = /* @__PURE__ */ e(((e, t) => {
	var n = V();
	t.exports = function(e, t, r) {
		var i = n(r, "frameWidth", null), a = n(r, "frameHeight", i);
		if (!i) throw Error("TextureManager.SpriteSheetFromAtlas: Invalid frameWidth given.");
		var o = e.source[0];
		e.add("__BASE", 0, 0, 0, o.width, o.height);
		var s = n(r, "startFrame", 0), c = n(r, "endFrame", -1), l = n(r, "margin", 0), u = n(r, "spacing", 0), d = t.cutX, f = t.cutY, p = t.cutWidth, m = t.cutHeight, h = t.realWidth, g = t.realHeight, _ = Math.floor((h - l + u) / (i + u)), v = Math.floor((g - l + u) / (a + u)), y = _ * v, b = t.x, x = i - b, S = i - (h - p - b), C = t.y, w = a - C, T = a - (g - m - C);
		(s > y || s < -y) && (s = 0), s < 0 && (s = y + s), c !== -1 && (y = s + (c + 1));
		for (var E, D = l, O = l, k = 0, A = 0, j = 0; j < v; j++) {
			for (var M = j === 0, N = j === v - 1, P = 0; P < _; P++) {
				var F = P === 0, ee = P === _ - 1;
				if (E = e.add(k, A, d + D, f + O, i, a), F || M || ee || N) {
					var te = F ? b : 0, ne = M ? C : 0, I = 0, L = 0;
					F && (I += i - x), ee && (I += i - S), M && (L += a - w), N && (L += a - T);
					var R = i - I, z = a - L;
					E.cutWidth = R, E.cutHeight = z, E.setTrim(i, a, te, ne, R, z);
				}
				D += u, D += F ? x : ee ? S : i, k++;
			}
			D = l, O += u, O += M ? w : N ? T : a;
		}
		return e;
	};
})), td = /* @__PURE__ */ e(((e, t) => {
	var n = 0, r = function(e, t, r, i) {
		var a = n - i.y - i.height;
		e.add(r, t, i.x, a, i.width, i.height);
	};
	t.exports = function(e, t, i) {
		var a = e.source[t];
		e.add("__BASE", t, 0, 0, a.width, a.height), n = a.height;
		for (var o = i.split("\n"), s = /^[ ]*(- )*(\w+)+[: ]+(.*)/, c = "", l = "", u = {
			x: 0,
			y: 0,
			width: 0,
			height: 0
		}, d = 0; d < o.length; d++) {
			var f = o[d].match(s);
			if (f) {
				var p = f[1] === "- ", m = f[2], h = f[3];
				if (p && (l !== c && (r(e, t, l, u), c = l), u = {
					x: 0,
					y: 0,
					width: 0,
					height: 0
				}), m === "name") l = h;
				else switch (m) {
					case "x":
					case "y":
					case "width":
					case "height": u[m] = parseInt(h, 10);
				}
			}
		}
		return l !== c && r(e, t, l, u), e;
	};
})), nd = /* @__PURE__ */ e(((e, t) => {
	t.exports = {
		AtlasXML: Ku(),
		Canvas: qu(),
		Image: Ju(),
		JSONArray: Yu(),
		JSONHash: Xu(),
		KTXParser: Zu(),
		PVRParser: Qu(),
		SpriteSheet: $u(),
		SpriteSheetFromAtlas: ed(),
		UnityYAML: td()
	};
})), rd = /* @__PURE__ */ e(((e, t) => {
	var n = ft(), r = vu(), o = c(), s = xr(), l = i(), u = yu(), d = D(), f = Io(), p = zn(), m = B(), h = xu(), g = C(), _ = Gu(), v = a(), y = nd(), b = en(), x = _u();
	t.exports = new o({
		Extends: d,
		initialize: function(e) {
			d.call(this), this.game = e, this.name = "TextureManager", this.list = {}, this._tempCanvas = n.create2D(this), this._tempContext = this._tempCanvas.getContext("2d", { willReadFrequently: !0 }), this._pending = 0, this.stamp, this.stampCrop = new b(), this.silentWarnings = !1, e.events.once(m.BOOT, this.boot, this);
		},
		boot: function() {
			this._pending = 3, this.on(f.LOAD, this.updatePending, this), this.on(f.ERROR, this.updatePending, this);
			var e = this.game.config;
			e.defaultImage !== null && this.addBase64("__DEFAULT", e.defaultImage), e.missingImage !== null && this.addBase64("__MISSING", e.missingImage), e.whiteImage !== null && this.addBase64("__WHITE", e.whiteImage), this.game.renderer && this.game.renderer.gl && this.addUint8Array("__NORMAL", new Uint8Array([
				127,
				127,
				255,
				255
			]), 1, 1), this.game.events.once(m.DESTROY, this.destroy, this), this.game.events.once(m.SYSTEM_READY, function(e) {
				this.stamp = new _(e).setOrigin(0);
			}, this);
		},
		updatePending: function() {
			this._pending--, this._pending === 0 && (this.off(f.LOAD), this.off(f.ERROR), this.emit(f.READY));
		},
		checkKey: function(e) {
			return !e || typeof e != "string" || this.exists(e) ? (this.silentWarnings || console.error("Texture key already in use: " + e), !1) : !0;
		},
		remove: function(e) {
			if (typeof e == "string") {
				if (this.exists(e)) e = this.get(e);
				else return this.silentWarnings || console.warn("No texture found matching key: " + e), this;
			}
			var t = e.key;
			return this.list.hasOwnProperty(t) && (e.destroy(), this.emit(f.REMOVE, t), this.emit(f.REMOVE_KEY + t)), this;
		},
		removeKey: function(e) {
			return this.list.hasOwnProperty(e) && delete this.list[e], this;
		},
		addBase64: function(e, t) {
			if (this.checkKey(e)) {
				var n = this, r = new Image();
				r.onerror = function() {
					n.emit(f.ERROR, e);
				}, r.onload = function() {
					var t = n.create(e, r);
					t && (y.Image(t, 0), n.emit(f.ADD, e, t), n.emit(f.ADD_KEY + e, t), n.emit(f.LOAD, e, t));
				}, r.src = t;
			}
			return this;
		},
		getBase64: function(e, t, r, i) {
			r === void 0 && (r = "image/png"), i === void 0 && (i = .92);
			var a = "", o = this.getFrame(e, t);
			if (o && (o.source.isRenderTexture || o.source.isGLTexture)) this.silentWarnings || console.warn("Cannot getBase64 from WebGL Texture");
			else if (o) {
				var s = o.canvasData, c = n.create2D(this, s.width, s.height), l = c.getContext("2d", { willReadFrequently: !0 });
				s.width > 0 && s.height > 0 && l.drawImage(o.source.image, s.x, s.y, s.width, s.height, 0, 0, s.width, s.height), a = c.toDataURL(r, i), n.remove(c);
			}
			return a;
		},
		addImage: function(e, t, n) {
			var r = null;
			return this.checkKey(e) && (r = this.create(e, t), y.Image(r, 0), n && r.setDataSource(n), this.emit(f.ADD, e, r), this.emit(f.ADD_KEY + e, r)), r;
		},
		addGLTexture: function(e, t) {
			var n = null;
			if (this.checkKey(e)) {
				var r = t.width, i = t.height;
				n = this.create(e, t, r, i), n.add("__BASE", 0, 0, 0, r, i), this.emit(f.ADD, e, n), this.emit(f.ADD_KEY + e, n);
			}
			return n;
		},
		addCompressedTexture: function(e, t, n) {
			var r = null;
			if (this.checkKey(e)) {
				if (r = this.create(e, t), r.add("__BASE", 0, 0, 0, t.width, t.height), n) {
					var i = function(e, t, n) {
						Array.isArray(n.textures) || Array.isArray(n.frames) ? y.JSONArray(e, t, n) : y.JSONHash(e, t, n);
					};
					if (Array.isArray(n)) for (var a = 0; a < n.length; a++) i(r, a, n[a]);
					else i(r, 0, n);
				}
				this.emit(f.ADD, e, r), this.emit(f.ADD_KEY + e, r);
			}
			return r;
		},
		addRenderTexture: function(e, t) {
			var n = null;
			return this.checkKey(e) && (n = this.create(e, t), n.add("__BASE", 0, 0, 0, t.width, t.height), this.emit(f.ADD, e, n), this.emit(f.ADD_KEY + e, n)), n;
		},
		generate: function(e, t) {
			if (this.checkKey(e)) {
				var r = n.create(this, 1, 1);
				return t.canvas = r, h(t), this.addCanvas(e, r);
			}
			return null;
		},
		createCanvas: function(e, t, r) {
			if (t === void 0 && (t = 256), r === void 0 && (r = 256), this.checkKey(e)) {
				var i = n.create(this, t, r, l.CANVAS, !0);
				return this.addCanvas(e, i);
			}
			return null;
		},
		addCanvas: function(e, t, n) {
			n === void 0 && (n = !1);
			var i = null;
			return n ? i = new r(this, e, t, t.width, t.height) : this.checkKey(e) && (i = new r(this, e, t, t.width, t.height), this.list[e] = i, this.emit(f.ADD, e, i), this.emit(f.ADD_KEY + e, i)), i;
		},
		addDynamicTexture: function(e, t, n) {
			var r = null;
			return typeof e == "string" && !this.exists(e) ? r = new u(this, e, t, n) : (r = e, e = r.key), this.checkKey(e) ? (this.list[e] = r, this.emit(f.ADD, e, r), this.emit(f.ADD_KEY + e, r)) : r = null, r;
		},
		addAtlas: function(e, t, n, r) {
			return Array.isArray(n.textures) || Array.isArray(n.frames) ? this.addAtlasJSONArray(e, t, n, r) : this.addAtlasJSONHash(e, t, n, r);
		},
		addAtlasJSONArray: function(e, t, n, r) {
			var i = null;
			if (t instanceof x ? (e = t.key, i = t) : this.checkKey(e) && (i = this.create(e, t)), i) {
				if (Array.isArray(n)) for (var a = n.length === 1, o = 0; o < i.source.length; o++) {
					var s = a ? n[0] : n[o];
					y.JSONArray(i, o, s);
				}
				else y.JSONArray(i, 0, n);
				r && i.setDataSource(r), this.emit(f.ADD, e, i), this.emit(f.ADD_KEY + e, i);
			}
			return i;
		},
		addAtlasJSONHash: function(e, t, n, r) {
			var i = null;
			if (t instanceof x ? (e = t.key, i = t) : this.checkKey(e) && (i = this.create(e, t)), i) {
				if (Array.isArray(n)) for (var a = 0; a < n.length; a++) y.JSONHash(i, a, n[a]);
				else y.JSONHash(i, 0, n);
				r && i.setDataSource(r), this.emit(f.ADD, e, i), this.emit(f.ADD_KEY + e, i);
			}
			return i;
		},
		addAtlasXML: function(e, t, n, r) {
			var i = null;
			return t instanceof x ? (e = t.key, i = t) : this.checkKey(e) && (i = this.create(e, t)), i && (y.AtlasXML(i, 0, n), r && i.setDataSource(r), this.emit(f.ADD, e, i), this.emit(f.ADD_KEY + e, i)), i;
		},
		addUnityAtlas: function(e, t, n, r) {
			var i = null;
			return t instanceof x ? (e = t.key, i = t) : this.checkKey(e) && (i = this.create(e, t)), i && (y.UnityYAML(i, 0, n), r && i.setDataSource(r), this.emit(f.ADD, e, i), this.emit(f.ADD_KEY + e, i)), i;
		},
		addSpriteSheet: function(e, t, n, r) {
			var i = null;
			if (t instanceof x ? (e = t.key, i = t) : this.checkKey(e) && (i = this.create(e, t)), i) {
				var a = i.source[0].width, o = i.source[0].height;
				y.SpriteSheet(i, 0, 0, 0, a, o, n), r && i.setDataSource(r), this.emit(f.ADD, e, i), this.emit(f.ADD_KEY + e, i);
			}
			return i;
		},
		addSpriteSheetFromAtlas: function(e, t) {
			if (!this.checkKey(e)) return null;
			var n = g(t, "atlas", null), r = g(t, "frame", null);
			if (n && r) {
				var i = this.get(n).get(r);
				if (i) {
					var a = i.source.image;
					a ||= i.source.glTexture;
					var o = this.create(e, a);
					return i.trimmed ? y.SpriteSheetFromAtlas(o, i, t) : y.SpriteSheet(o, 0, i.cutX, i.cutY, i.cutWidth, i.cutHeight, t), this.emit(f.ADD, e, o), this.emit(f.ADD_KEY + e, o), o;
				}
			}
		},
		addUint8Array: function(e, t, n, r) {
			if (!this.checkKey(e) || t.length / 4 !== n * r) return null;
			var i = this.create(e, t, n, r);
			return i.add("__BASE", 0, 0, 0, n, r), this.emit(f.ADD, e, i), this.emit(f.ADD_KEY + e, i), i;
		},
		create: function(e, t, n, r) {
			var i = null;
			return this.checkKey(e) && (i = new x(this, e, t, n, r), this.list[e] = i), i;
		},
		exists: function(e) {
			return this.list.hasOwnProperty(e);
		},
		get: function(e) {
			return e === void 0 && (e = "__DEFAULT"), this.list[e] ? this.list[e] : e instanceof x ? e : e instanceof p ? e.texture : this.list.__MISSING;
		},
		cloneFrame: function(e, t) {
			if (this.list[e]) return this.list[e].get(t).clone();
		},
		getFrame: function(e, t) {
			if (this.list[e]) return this.list[e].get(t);
		},
		parseFrame: function(e) {
			if (e) {
				if (typeof e == "string") return this.getFrame(e);
				if (Array.isArray(e) && e.length === 2) return this.getFrame(e[0], e[1]);
				if (v(e)) return this.getFrame(e.key, e.frame);
				if (e instanceof x) return e.get();
				if (e instanceof p) return e;
			}
		},
		getTextureKeys: function() {
			var e = [];
			for (var t in this.list) t !== "__DEFAULT" && t !== "__MISSING" && t !== "__WHITE" && t !== "__NORMAL" && e.push(t);
			return e;
		},
		getPixel: function(e, t, n, r) {
			var i = this.getFrame(n, r);
			if (i) {
				e -= i.x, t -= i.y;
				var a = i.data.cut;
				if (e += a.x, t += a.y, e >= a.x && e < a.r && t >= a.y && t < a.b) {
					var o = this._tempContext;
					o.clearRect(0, 0, 1, 1), o.drawImage(i.source.image, e, t, 1, 1, 0, 0, 1, 1);
					var c = o.getImageData(0, 0, 1, 1);
					return new s(c.data[0], c.data[1], c.data[2], c.data[3]);
				}
			}
			return null;
		},
		getPixelAlpha: function(e, t, n, r) {
			var i = this.getFrame(n, r);
			if (i) {
				e -= i.x, t -= i.y;
				var a = i.data.cut;
				if (e += a.x, t += a.y, e >= a.x && e < a.r && t >= a.y && t < a.b) {
					var o = this._tempContext;
					return o.clearRect(0, 0, 1, 1), o.drawImage(i.source.image, e, t, 1, 1, 0, 0, 1, 1), o.getImageData(0, 0, 1, 1).data[3];
				}
			}
			return null;
		},
		setTexture: function(e, t, n) {
			return this.list[t] && (e.texture = this.list[t], e.frame = e.texture.get(n)), e;
		},
		renameTexture: function(e, t) {
			var n = this.get(e);
			return n && e !== t ? (n.key = t, this.list[t] = n, delete this.list[e], !0) : !1;
		},
		each: function(e, t) {
			for (var n = [null], r = 1; r < arguments.length; r++) n.push(arguments[r]);
			for (var i in this.list) n[0] = this.list[i], e.apply(t, n);
		},
		resetStamp: function(e, t) {
			e === void 0 && (e = 1), t === void 0 && (t = 16777215);
			var n = this.stamp;
			return n.setCrop(), n.setPosition(0), n.setAngle(0), n.setScale(1), n.setAlpha(e), n.setTint(t), n.setTexture("__WHITE"), n;
		},
		destroy: function() {
			for (var e in this.list) this.list[e].destroy();
			this.list = {}, this.stamp.destroy(), this.game = null, this.stamp = null, n.remove(this._tempCanvas);
		}
	});
})), id = /* @__PURE__ */ e(((e, t) => {
	t.exports = "complete";
})), ad = /* @__PURE__ */ e(((e, t) => {
	t.exports = "decoded";
})), od = /* @__PURE__ */ e(((e, t) => {
	t.exports = "decodedall";
})), sd = /* @__PURE__ */ e(((e, t) => {
	t.exports = "destroy";
})), cd = /* @__PURE__ */ e(((e, t) => {
	t.exports = "detune";
})), ld = /* @__PURE__ */ e(((e, t) => {
	t.exports = "detune";
})), ud = /* @__PURE__ */ e(((e, t) => {
	t.exports = "mute";
})), dd = /* @__PURE__ */ e(((e, t) => {
	t.exports = "rate";
})), fd = /* @__PURE__ */ e(((e, t) => {
	t.exports = "volume";
})), pd = /* @__PURE__ */ e(((e, t) => {
	t.exports = "loop";
})), md = /* @__PURE__ */ e(((e, t) => {
	t.exports = "looped";
})), hd = /* @__PURE__ */ e(((e, t) => {
	t.exports = "mute";
})), gd = /* @__PURE__ */ e(((e, t) => {
	t.exports = "pan";
})), _d = /* @__PURE__ */ e(((e, t) => {
	t.exports = "pauseall";
})), vd = /* @__PURE__ */ e(((e, t) => {
	t.exports = "pause";
})), yd = /* @__PURE__ */ e(((e, t) => {
	t.exports = "play";
})), bd = /* @__PURE__ */ e(((e, t) => {
	t.exports = "rate";
})), xd = /* @__PURE__ */ e(((e, t) => {
	t.exports = "resumeall";
})), Sd = /* @__PURE__ */ e(((e, t) => {
	t.exports = "resume";
})), Cd = /* @__PURE__ */ e(((e, t) => {
	t.exports = "seek";
})), wd = /* @__PURE__ */ e(((e, t) => {
	t.exports = "stopall";
})), Td = /* @__PURE__ */ e(((e, t) => {
	t.exports = "stop";
})), Ed = /* @__PURE__ */ e(((e, t) => {
	t.exports = "unlocked";
})), Dd = /* @__PURE__ */ e(((e, t) => {
	t.exports = "volume";
})), Od = /* @__PURE__ */ e(((e, t) => {
	t.exports = {
		COMPLETE: id(),
		DECODED: ad(),
		DECODED_ALL: od(),
		DESTROY: sd(),
		DETUNE: cd(),
		GLOBAL_DETUNE: ld(),
		GLOBAL_MUTE: ud(),
		GLOBAL_RATE: dd(),
		GLOBAL_VOLUME: fd(),
		LOOP: pd(),
		LOOPED: md(),
		MUTE: hd(),
		PAN: gd(),
		PAUSE_ALL: _d(),
		PAUSE: vd(),
		PLAY: yd(),
		RATE: bd(),
		RESUME_ALL: xd(),
		RESUME: Sd(),
		SEEK: Cd(),
		STOP_ALL: wd(),
		STOP: Td(),
		UNLOCKED: Ed(),
		VOLUME: Dd()
	};
})), kd = /* @__PURE__ */ e(((e, t) => {
	var n = c(), r = lu(), i = D(), a = Od(), o = B(), s = He(), l = Ue(), u = X(), d = K();
	t.exports = new n({
		Extends: i,
		initialize: function(e) {
			i.call(this), this.game = e, this.jsonCache = e.cache.json, this.sounds = [], this.mute = !1, this.volume = 1, this.pauseOnBlur = !0, this._rate = 1, this._detune = 0, this.locked = this.locked || !1, this.unlocked = !1, this.gameLostFocus = !1, this.listenerPosition = new d();
			var t = e.events;
			t.on(o.BLUR, this.onGameBlur, this), t.on(o.FOCUS, this.onGameFocus, this), t.on(o.PRE_STEP, this.update, this), t.once(o.DESTROY, this.destroy, this);
		},
		add: u,
		addAudioSprite: function(e, t) {
			t === void 0 && (t = {});
			var n = this.add(e, t);
			for (var i in n.spritemap = this.jsonCache.get(e).spritemap, n.spritemap) if (n.spritemap.hasOwnProperty(i)) {
				var a = r(t), o = n.spritemap[i];
				a.loop = o.hasOwnProperty("loop") ? o.loop : !1, n.addMarker({
					name: i,
					start: o.start,
					duration: o.end - o.start,
					config: a
				});
			}
			return n;
		},
		get: function(e) {
			return l(this.sounds, "key", e);
		},
		getAll: function(e) {
			return e ? s(this.sounds, "key", e) : s(this.sounds);
		},
		getAllPlaying: function() {
			return s(this.sounds, "isPlaying", !0);
		},
		play: function(e, t) {
			var n = this.add(e);
			return n.once(a.COMPLETE, n.destroy, n), t ? t.name ? (n.addMarker(t), n.play(t.name)) : n.play(t) : n.play();
		},
		playAudioSprite: function(e, t, n) {
			var r = this.addAudioSprite(e);
			return r.once(a.COMPLETE, r.destroy, r), r.play(t, n);
		},
		remove: function(e) {
			var t = this.sounds.indexOf(e);
			return t !== -1 && (e.destroy(), this.sounds.splice(t, 1), !0);
		},
		removeAll: function() {
			this.sounds.forEach(function(e) {
				e.destroy();
			}), this.sounds.length = 0;
		},
		removeByKey: function(e) {
			for (var t = 0, n = this.sounds.length - 1; n >= 0; n--) {
				var r = this.sounds[n];
				r.key === e && (r.destroy(), this.sounds.splice(n, 1), t++);
			}
			return t;
		},
		pauseAll: function() {
			this.forEachActiveSound(function(e) {
				e.pause();
			}), this.emit(a.PAUSE_ALL, this);
		},
		resumeAll: function() {
			this.forEachActiveSound(function(e) {
				e.resume();
			}), this.emit(a.RESUME_ALL, this);
		},
		setListenerPosition: u,
		stopAll: function() {
			this.forEachActiveSound(function(e) {
				e.stop();
			}), this.emit(a.STOP_ALL, this);
		},
		stopByKey: function(e) {
			var t = 0;
			return this.getAll(e).forEach(function(e) {
				e.stop() && t++;
			}), t;
		},
		isPlaying: function(e) {
			var t = this.sounds.length - 1, n;
			if (e === void 0) {
				for (; t >= 0; t--) if (n = this.sounds[t], n.isPlaying) return !0;
			} else for (; t >= 0; t--) if (n = this.sounds[t], n.key === e && n.isPlaying) return !0;
			return !1;
		},
		unlock: u,
		onBlur: u,
		onFocus: u,
		onGameBlur: function() {
			this.gameLostFocus = !0, this.pauseOnBlur && this.onBlur();
		},
		onGameFocus: function() {
			this.gameLostFocus = !1, this.pauseOnBlur && this.onFocus();
		},
		update: function(e, t) {
			this.unlocked && (this.unlocked = !1, this.locked = !1, this.emit(a.UNLOCKED, this));
			for (var n = this.sounds.length - 1; n >= 0; n--) this.sounds[n].pendingRemove && this.sounds.splice(n, 1);
			this.sounds.forEach(function(n) {
				n.update(e, t);
			});
		},
		destroy: function() {
			this.game.events.off(o.BLUR, this.onGameBlur, this), this.game.events.off(o.FOCUS, this.onGameFocus, this), this.game.events.off(o.PRE_STEP, this.update, this), this.removeAllListeners(), this.removeAll(), this.sounds.length = 0, this.sounds = null, this.listenerPosition = null, this.game = null;
		},
		forEachActiveSound: function(e, t) {
			var n = this;
			this.sounds.forEach(function(r, i) {
				r && !r.pendingRemove && e.call(t || n, r, i, n.sounds);
			});
		},
		setRate: function(e) {
			return this.rate = e, this;
		},
		rate: {
			get: function() {
				return this._rate;
			},
			set: function(e) {
				this._rate = e, this.forEachActiveSound(function(e) {
					e.calculateRate();
				}), this.emit(a.GLOBAL_RATE, this, e);
			}
		},
		setDetune: function(e) {
			return this.detune = e, this;
		},
		detune: {
			get: function() {
				return this._detune;
			},
			set: function(e) {
				this._detune = e, this.forEachActiveSound(function(e) {
					e.calculateRate();
				}), this.emit(a.GLOBAL_DETUNE, this, e);
			}
		}
	});
})), Ad = /* @__PURE__ */ e(((e, t) => {
	var n = c(), r = D(), i = Od(), a = o();
	t.exports = new n({
		Extends: r,
		initialize: function(e, t, n) {
			r.call(this), this.manager = e, this.key = t, this.isPlaying = !1, this.isPaused = !1, this.totalRate = 1, this.duration = this.duration || 0, this.totalDuration = this.totalDuration || 0, this.config = {
				mute: !1,
				volume: 1,
				rate: 1,
				detune: 0,
				seek: 0,
				loop: !1,
				delay: 0,
				pan: 0
			}, this.currentConfig = this.config, this.config = a(this.config, n), this.markers = {}, this.currentMarker = null, this.pendingRemove = !1;
		},
		addMarker: function(e) {
			return !e || !e.name || typeof e.name != "string" ? !1 : this.markers[e.name] ? (console.error("addMarker " + e.name + " already exists in Sound"), !1) : (e = a(!0, {
				name: "",
				start: 0,
				duration: this.totalDuration - (e.start || 0),
				config: {
					mute: !1,
					volume: 1,
					rate: 1,
					detune: 0,
					seek: 0,
					loop: !1,
					delay: 0,
					pan: 0
				}
			}, e), this.markers[e.name] = e, !0);
		},
		updateMarker: function(e) {
			return !e || !e.name || typeof e.name != "string" ? !1 : this.markers[e.name] ? (this.markers[e.name] = a(!0, this.markers[e.name], e), !0) : (console.warn("Audio Marker: " + e.name + " missing in Sound: " + this.key), !1);
		},
		removeMarker: function(e) {
			var t = this.markers[e];
			return t ? (this.markers[e] = null, t) : null;
		},
		play: function(e, t) {
			if (e === void 0 && (e = ""), typeof e == "object" && (t = e, e = ""), typeof e != "string") return !1;
			if (!e) this.currentMarker = null, this.currentConfig = this.config, this.duration = this.totalDuration;
			else {
				if (!this.markers[e]) return console.warn("Marker: " + e + " missing in Sound: " + this.key), !1;
				this.currentMarker = this.markers[e], this.currentConfig = this.currentMarker.config, this.duration = this.currentMarker.duration;
			}
			return this.resetConfig(), this.currentConfig = a(this.currentConfig, t), this.isPlaying = !0, this.isPaused = !1, !0;
		},
		pause: function() {
			return this.isPaused || !this.isPlaying ? !1 : (this.isPlaying = !1, this.isPaused = !0, !0);
		},
		resume: function() {
			return !this.isPaused || this.isPlaying ? !1 : (this.isPlaying = !0, this.isPaused = !1, !0);
		},
		stop: function() {
			return !this.isPaused && !this.isPlaying ? !1 : (this.isPlaying = !1, this.isPaused = !1, this.resetConfig(), !0);
		},
		applyConfig: function() {
			this.mute = this.currentConfig.mute, this.volume = this.currentConfig.volume, this.rate = this.currentConfig.rate, this.detune = this.currentConfig.detune, this.loop = this.currentConfig.loop, this.pan = this.currentConfig.pan;
		},
		resetConfig: function() {
			this.currentConfig.seek = 0, this.currentConfig.delay = 0;
		},
		update: X(),
		calculateRate: function() {
			var e = 1.0005777895065548 ** (this.currentConfig.detune + this.manager.detune);
			this.totalRate = this.currentConfig.rate * this.manager.rate * e;
		},
		destroy: function() {
			this.pendingRemove || (this.stop(), this.emit(i.DESTROY, this), this.removeAllListeners(), this.pendingRemove = !0, this.manager = null, this.config = null, this.currentConfig = null, this.markers = null, this.currentMarker = null);
		}
	});
})), jd = /* @__PURE__ */ e(((e, t) => {
	var n = Ad(), r = c(), i = Od(), a = s();
	t.exports = new r({
		Extends: n,
		initialize: function(e, t, r) {
			if (r === void 0 && (r = {}), this.tags = e.game.cache.audio.get(t), !this.tags) throw Error("No cached audio asset with key \"" + t);
			this.audio = null, this.startTime = 0, this.previousTime = 0, this.duration = this.tags[0].duration, this.totalDuration = this.tags[0].duration, n.call(this, e, t, r);
		},
		play: function(e, t) {
			return this.manager.isLocked(this, "play", [e, t]) || !n.prototype.play.call(this, e, t) || !this.pickAndPlayAudioTag() ? !1 : (this.emit(i.PLAY, this), !0);
		},
		pause: function() {
			return this.manager.isLocked(this, "pause") || this.startTime > 0 || !n.prototype.pause.call(this) ? !1 : (this.currentConfig.seek = this.audio.currentTime - (this.currentMarker ? this.currentMarker.start : 0), this.stopAndReleaseAudioTag(), this.emit(i.PAUSE, this), !0);
		},
		resume: function() {
			return this.manager.isLocked(this, "resume") || this.startTime > 0 || !n.prototype.resume.call(this) || !this.pickAndPlayAudioTag() ? !1 : (this.emit(i.RESUME, this), !0);
		},
		stop: function() {
			return this.manager.isLocked(this, "stop") || !n.prototype.stop.call(this) ? !1 : (this.stopAndReleaseAudioTag(), this.emit(i.STOP, this), !0);
		},
		pickAndPlayAudioTag: function() {
			if (!this.pickAudioTag()) return this.reset(), !1;
			var e = this.currentConfig.seek, t = this.currentConfig.delay, n = (this.currentMarker ? this.currentMarker.start : 0) + e;
			return this.previousTime = n, this.audio.currentTime = n, this.applyConfig(), t === 0 ? (this.startTime = 0, this.audio.paused && this.playCatchPromise()) : (this.startTime = window.performance.now() + t * 1e3, this.audio.paused || this.audio.pause()), this.resetConfig(), !0;
		},
		pickAudioTag: function() {
			if (this.audio) return !0;
			for (var e = 0; e < this.tags.length; e++) {
				var t = this.tags[e];
				if (t.dataset.used === "false") return t.dataset.used = "true", this.audio = t, !0;
			}
			if (!this.manager.override) return !1;
			var n = [];
			this.manager.forEachActiveSound(function(e) {
				e.key === this.key && e.audio && n.push(e);
			}, this), n.sort(function(e, t) {
				return e.loop === t.loop ? t.seek / t.duration - e.seek / e.duration : e.loop ? 1 : -1;
			});
			var r = n[0];
			return this.audio = r.audio, r.reset(), r.audio = null, r.startTime = 0, r.previousTime = 0, !0;
		},
		playCatchPromise: function() {
			var e = this.audio.play();
			e && e.catch(function(e) {
				console.warn(e);
			});
		},
		stopAndReleaseAudioTag: function() {
			this.startTime = 0, this.previousTime = 0, this.audio &&= (this.audio.pause(), this.audio.dataset.used = "false", null);
		},
		reset: function() {
			n.prototype.stop.call(this);
		},
		onBlur: function() {
			this.isPlaying = !1, this.isPaused = !0, this.currentConfig.seek = this.audio.currentTime - (this.currentMarker ? this.currentMarker.start : 0), this.currentConfig.delay = Math.max(0, (this.startTime - window.performance.now()) / 1e3), this.stopAndReleaseAudioTag();
		},
		onFocus: function() {
			this.isPlaying = !0, this.isPaused = !1, this.pickAndPlayAudioTag();
		},
		update: function(e) {
			if (this.isPlaying) {
				if (this.startTime > 0) this.startTime < e - this.manager.audioPlayDelay && (this.audio.currentTime += Math.max(0, e - this.startTime) / 1e3, this.startTime = 0, this.previousTime = this.audio.currentTime, this.playCatchPromise());
				else {
					var t = this.currentMarker ? this.currentMarker.start : 0, n = t + this.duration, r = this.audio.currentTime;
					if (this.currentConfig.loop) r >= n - this.manager.loopEndOffset ? (this.audio.currentTime = t + Math.max(0, r - n), r = this.audio.currentTime) : r < t && (this.audio.currentTime += t, r = this.audio.currentTime), r < this.previousTime && this.emit(i.LOOPED, this);
					else if (r >= n) {
						this.reset(), this.stopAndReleaseAudioTag(), this.emit(i.COMPLETE, this);
						return;
					}
					this.previousTime = r;
				}
			}
		},
		destroy: function() {
			n.prototype.destroy.call(this), this.tags = null, this.audio && this.stopAndReleaseAudioTag();
		},
		updateMute: function() {
			this.audio && (this.audio.muted = this.currentConfig.mute || this.manager.mute);
		},
		updateVolume: function() {
			this.audio && (this.audio.volume = a(this.currentConfig.volume * this.manager.volume, 0, 1));
		},
		calculateRate: function() {
			n.prototype.calculateRate.call(this), this.audio && (this.audio.playbackRate = this.totalRate);
		},
		mute: {
			get: function() {
				return this.currentConfig.mute;
			},
			set: function(e) {
				this.currentConfig.mute = e, this.manager.isLocked(this, "mute", e) || (this.updateMute(), this.emit(i.MUTE, this, e));
			}
		},
		setMute: function(e) {
			return this.mute = e, this;
		},
		volume: {
			get: function() {
				return this.currentConfig.volume;
			},
			set: function(e) {
				this.currentConfig.volume = e, this.manager.isLocked(this, "volume", e) || (this.updateVolume(), this.emit(i.VOLUME, this, e));
			}
		},
		setVolume: function(e) {
			return this.volume = e, this;
		},
		rate: {
			get: function() {
				return this.currentConfig.rate;
			},
			set: function(e) {
				this.currentConfig.rate = e, this.manager.isLocked(this, i.RATE, e) || (this.calculateRate(), this.emit(i.RATE, this, e));
			}
		},
		setRate: function(e) {
			return this.rate = e, this;
		},
		detune: {
			get: function() {
				return this.currentConfig.detune;
			},
			set: function(e) {
				this.currentConfig.detune = e, this.manager.isLocked(this, i.DETUNE, e) || (this.calculateRate(), this.emit(i.DETUNE, this, e));
			}
		},
		setDetune: function(e) {
			return this.detune = e, this;
		},
		seek: {
			get: function() {
				return this.isPlaying ? this.audio.currentTime - (this.currentMarker ? this.currentMarker.start : 0) : this.isPaused ? this.currentConfig.seek : 0;
			},
			set: function(e) {
				this.manager.isLocked(this, "seek", e) || this.startTime > 0 || (this.isPlaying || this.isPaused) && (e = Math.min(Math.max(0, e), this.duration), this.isPlaying ? (this.previousTime = e, this.audio.currentTime = e) : this.isPaused && (this.currentConfig.seek = e), this.emit(i.SEEK, this, e));
			}
		},
		setSeek: function(e) {
			return this.seek = e, this;
		},
		loop: {
			get: function() {
				return this.currentConfig.loop;
			},
			set: function(e) {
				this.currentConfig.loop = e, this.manager.isLocked(this, "loop", e) || (this.audio && (this.audio.loop = e), this.emit(i.LOOP, this, e));
			}
		},
		setLoop: function(e) {
			return this.loop = e, this;
		},
		pan: {
			get: function() {
				return this.currentConfig.pan;
			},
			set: function(e) {
				this.currentConfig.pan = e, this.emit(i.PAN, this, e);
			}
		},
		setPan: function(e) {
			return this.pan = e, this;
		}
	});
})), Md = /* @__PURE__ */ e(((e, t) => {
	var n = kd(), r = c(), i = Od(), a = jd();
	t.exports = new r({
		Extends: n,
		initialize: function(e) {
			this.override = !0, this.audioPlayDelay = .1, this.loopEndOffset = .05, this.onBlurPausedSounds = [], this.locked = "ontouchstart" in window, this.lockedActionsQueue = this.locked ? [] : null, this._mute = !1, this._volume = 1, n.call(this, e);
		},
		add: function(e, t) {
			var n = new a(this, e, t);
			return this.sounds.push(n), n;
		},
		unlock: function() {
			this.locked = !1;
			var e = this;
			if (this.game.cache.audio.entries.each(function(t, n) {
				for (var r = 0; r < n.length; r++) if (n[r].dataset.locked === "true") return e.locked = !0, !1;
				return !0;
			}), this.locked) {
				var t = !1, n = function() {
					t = !0;
				}, r = function() {
					if (t) t = !1;
					else {
						document.body.removeEventListener("touchmove", n), document.body.removeEventListener("touchend", r);
						var i = [];
						if (e.game.cache.audio.entries.each(function(e, t) {
							for (var n = 0; n < t.length; n++) {
								var r = t[n];
								r.dataset.locked === "true" && i.push(r);
							}
							return !0;
						}), i.length !== 0) {
							var a = i[i.length - 1];
							a.oncanplaythrough = function() {
								a.oncanplaythrough = null, i.forEach(function(e) {
									e.dataset.locked = "false";
								}), e.unlocked = !0;
							}, i.forEach(function(e) {
								e.load();
							});
						}
					}
				};
				this.once(i.UNLOCKED, function() {
					for (this.forEachActiveSound(function(e) {
						e.currentMarker === null && e.duration === 0 && (e.duration = e.tags[0].duration), e.totalDuration = e.tags[0].duration;
					}); this.lockedActionsQueue.length;) {
						var e = this.lockedActionsQueue.shift();
						e.sound[e.prop].apply ? e.sound[e.prop].apply(e.sound, e.value || []) : e.sound[e.prop] = e.value;
					}
				}, this), document.body.addEventListener("touchmove", n, !1), document.body.addEventListener("touchend", r, !1);
			}
		},
		onBlur: function() {
			this.forEachActiveSound(function(e) {
				e.isPlaying && (this.onBlurPausedSounds.push(e), e.onBlur());
			});
		},
		onFocus: function() {
			this.onBlurPausedSounds.forEach(function(e) {
				e.onFocus();
			}), this.onBlurPausedSounds.length = 0;
		},
		destroy: function() {
			n.prototype.destroy.call(this), this.onBlurPausedSounds.length = 0, this.onBlurPausedSounds = null;
		},
		isLocked: function(e, t, n) {
			return e.tags[0].dataset.locked === "true" && (this.lockedActionsQueue.push({
				sound: e,
				prop: t,
				value: n
			}), !0);
		},
		setMute: function(e) {
			return this.mute = e, this;
		},
		mute: {
			get: function() {
				return this._mute;
			},
			set: function(e) {
				this._mute = e, this.forEachActiveSound(function(e) {
					e.updateMute();
				}), this.emit(i.GLOBAL_MUTE, this, e);
			}
		},
		setVolume: function(e) {
			return this.volume = e, this;
		},
		volume: {
			get: function() {
				return this._volume;
			},
			set: function(e) {
				this._volume = e, this.forEachActiveSound(function(e) {
					e.updateVolume();
				}), this.emit(i.GLOBAL_VOLUME, this, e);
			}
		}
	});
})), Nd = /* @__PURE__ */ e(((e, t) => {
	var n = Ad(), r = c(), i = D(), a = o(), s = X(), l = function() {
		return !1;
	}, u = function() {
		return null;
	}, d = function() {
		return this;
	};
	t.exports = new r({
		Extends: i,
		initialize: function(e, t, n) {
			n === void 0 && (n = {}), i.call(this), this.manager = e, this.key = t, this.isPlaying = !1, this.isPaused = !1, this.totalRate = 1, this.duration = 0, this.totalDuration = 0, this.config = a({
				mute: !1,
				volume: 1,
				rate: 1,
				detune: 0,
				seek: 0,
				loop: !1,
				delay: 0,
				pan: 0
			}, n), this.currentConfig = this.config, this.mute = !1, this.volume = 1, this.rate = 1, this.detune = 0, this.seek = 0, this.loop = !1, this.pan = 0, this.markers = {}, this.currentMarker = null, this.pendingRemove = !1;
		},
		addMarker: l,
		updateMarker: l,
		removeMarker: u,
		play: l,
		pause: l,
		resume: l,
		stop: l,
		setMute: d,
		setVolume: d,
		setRate: d,
		setDetune: d,
		setSeek: d,
		setLoop: d,
		setPan: d,
		applyConfig: u,
		resetConfig: u,
		update: s,
		calculateRate: u,
		destroy: function() {
			n.prototype.destroy.call(this);
		}
	});
})), Pd = /* @__PURE__ */ e(((e, t) => {
	var n = kd(), r = c(), i = D(), a = Nd(), o = X();
	t.exports = new r({
		Extends: i,
		initialize: function(e) {
			i.call(this), this.game = e, this.sounds = [], this.mute = !1, this.volume = 1, this.rate = 1, this.detune = 0, this.pauseOnBlur = !0, this.locked = !1;
		},
		add: function(e, t) {
			var n = new a(this, e, t);
			return this.sounds.push(n), n;
		},
		addAudioSprite: function(e, t) {
			var n = this.add(e, t);
			return n.spritemap = {}, n;
		},
		get: function(e) {
			return n.prototype.get.call(this, e);
		},
		getAll: function(e) {
			return n.prototype.getAll.call(this, e);
		},
		play: function(e, t) {
			return !1;
		},
		playAudioSprite: function(e, t, n) {
			return !1;
		},
		remove: function(e) {
			return n.prototype.remove.call(this, e);
		},
		removeAll: function() {
			return n.prototype.removeAll.call(this);
		},
		removeByKey: function(e) {
			return n.prototype.removeByKey.call(this, e);
		},
		stopByKey: function(e) {
			return n.prototype.stopByKey.call(this, e);
		},
		onBlur: o,
		onFocus: o,
		onGameBlur: o,
		onGameFocus: o,
		pauseAll: o,
		resumeAll: o,
		stopAll: o,
		update: o,
		setRate: o,
		setDetune: o,
		setMute: o,
		setVolume: o,
		unlock: o,
		forEachActiveSound: function(e, t) {
			n.prototype.forEachActiveSound.call(this, e, t);
		},
		destroy: function() {
			n.prototype.destroy.call(this);
		}
	});
})), Fd = /* @__PURE__ */ e(((e, t) => {
	for (var n = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/", r = /* @__PURE__ */ new Uint8Array(256), i = 0; i < n.length; i++) r[n.charCodeAt(i)] = i;
	t.exports = function(e) {
		e = e.substr(e.indexOf(",") + 1);
		var t = e.length, n = t * .75, i = 0, a, o, s, c;
		e[t - 1] === "=" && (n--, e[t - 2] === "=" && n--);
		for (var l = new ArrayBuffer(n), u = new Uint8Array(l), d = 0; d < t; d += 4) a = r[e.charCodeAt(d)], o = r[e.charCodeAt(d + 1)], s = r[e.charCodeAt(d + 2)], c = r[e.charCodeAt(d + 3)], u[i++] = a << 2 | o >> 4, u[i++] = (o & 15) << 4 | s >> 2, u[i++] = (s & 3) << 6 | c & 63;
		return l;
	};
})), Id = /* @__PURE__ */ e(((e, t) => {
	var n = Ad(), r = c(), i = Od(), a = V();
	t.exports = new r({
		Extends: n,
		initialize: function(e, t, r) {
			if (r === void 0 && (r = {}), this.audioBuffer = e.game.cache.audio.get(t), !this.audioBuffer) throw Error("Audio key \"" + t + "\" not found in cache");
			this.source = null, this.loopSource = null, this.muteNode = e.context.createGain(), this.volumeNode = e.context.createGain(), this.pannerNode = null, this.spatialNode = null, this.spatialSource = null, this.playTime = 0, this.startTime = 0, this.loopTime = 0, this.rateUpdates = [], this.hasEnded = !1, this.hasLooped = !1, this.muteNode.connect(this.volumeNode), e.context.createPanner && (this.spatialNode = e.context.createPanner(), this.volumeNode.connect(this.spatialNode)), e.context.createStereoPanner ? (this.pannerNode = e.context.createStereoPanner(), e.context.createPanner ? this.spatialNode.connect(this.pannerNode) : this.volumeNode.connect(this.pannerNode), this.pannerNode.connect(e.destination)) : e.context.createPanner ? this.spatialNode.connect(e.destination) : this.volumeNode.connect(e.destination), this.duration = this.audioBuffer.duration, this.totalDuration = this.audioBuffer.duration, n.call(this, e, t, r);
		},
		play: function(e, t) {
			return n.prototype.play.call(this, e, t) ? (this.stopAndRemoveBufferSource(), this.createAndStartBufferSource(), this.emit(i.PLAY, this), !0) : !1;
		},
		pause: function() {
			return this.manager.context.currentTime < this.startTime || !n.prototype.pause.call(this) ? !1 : (this.currentConfig.seek = this.getCurrentTime(), this.stopAndRemoveBufferSource(), this.emit(i.PAUSE, this), !0);
		},
		resume: function() {
			return this.manager.context.currentTime < this.startTime || !n.prototype.resume.call(this) ? !1 : (this.createAndStartBufferSource(), this.emit(i.RESUME, this), !0);
		},
		stop: function() {
			return n.prototype.stop.call(this) ? (this.stopAndRemoveBufferSource(), this.emit(i.STOP, this), !0) : !1;
		},
		createAndStartBufferSource: function() {
			var e = this.currentConfig.seek, t = this.currentConfig.delay, n = this.manager.context.currentTime + t, r = (this.currentMarker ? this.currentMarker.start : 0) + e, i = this.duration - e;
			this.playTime = n - e, this.startTime = n, this.source = this.createBufferSource(), this.applyConfig(), this.source.start(Math.max(0, n), Math.max(0, r), Math.max(0, i)), this.resetConfig();
		},
		createAndStartLoopBufferSource: function() {
			var e = this.getLoopTime(), t = this.currentMarker ? this.currentMarker.start : 0, n = this.duration;
			this.loopTime = e, this.loopSource = this.createBufferSource(), this.loopSource.playbackRate.setValueAtTime(this.totalRate, 0), this.loopSource.start(Math.max(0, e), Math.max(0, t), Math.max(0, n));
		},
		createBufferSource: function() {
			var e = this, t = this.manager.context.createBufferSource();
			return t.buffer = this.audioBuffer, t.connect(this.muteNode), t.onended = function(t) {
				var n = t.target;
				(n === e.source || n === e.loopSource) && (e.currentConfig.loop ? e.hasLooped = !0 : e.hasEnded = !0);
			}, t;
		},
		stopAndRemoveBufferSource: function() {
			if (this.source) {
				var e = this.source;
				this.source = null, e.stop(), e.disconnect();
			}
			this.playTime = 0, this.startTime = 0, this.hasEnded = !1, this.stopAndRemoveLoopBufferSource();
		},
		stopAndRemoveLoopBufferSource: function() {
			this.loopSource &&= (this.loopSource.stop(), this.loopSource.disconnect(), null), this.loopTime = 0;
		},
		applyConfig: function() {
			this.rateUpdates.length = 0, this.rateUpdates.push({
				time: 0,
				rate: 1
			});
			var e = this.currentConfig.source;
			if (e && this.manager.context.createPanner) {
				var t = this.spatialNode;
				t.panningModel = a(e, "panningModel", "equalpower"), t.distanceModel = a(e, "distanceModel", "inverse"), t.orientationX.value = a(e, "orientationX", 0), t.orientationY.value = a(e, "orientationY", 0), t.orientationZ.value = a(e, "orientationZ", -1), t.refDistance = a(e, "refDistance", 1), t.maxDistance = a(e, "maxDistance", 1e4), t.rolloffFactor = a(e, "rolloffFactor", 1), t.coneInnerAngle = a(e, "coneInnerAngle", 360), t.coneOuterAngle = a(e, "coneOuterAngle", 0), t.coneOuterGain = a(e, "coneOuterGain", 0), this.spatialSource = a(e, "follow", null), this.spatialSource || (t.positionX.value = a(e, "x", 0), t.positionY.value = a(e, "y", 0), t.positionZ.value = a(e, "z", 0));
			}
			n.prototype.applyConfig.call(this);
		},
		x: {
			get: function() {
				return this.spatialNode ? this.spatialNode.positionX : 0;
			},
			set: function(e) {
				this.spatialNode && (this.spatialNode.positionX.value = e);
			}
		},
		y: {
			get: function() {
				return this.spatialNode ? this.spatialNode.positionY : 0;
			},
			set: function(e) {
				this.spatialNode && (this.spatialNode.positionY.value = e);
			}
		},
		update: function() {
			if (this.isPlaying && this.spatialSource) {
				var e = a(this.spatialSource, "x", null), t = a(this.spatialSource, "y", null);
				e && e !== this._spatialx && (this._spatialx = this.spatialNode.positionX.value = e), t && t !== this._spatialy && (this._spatialy = this.spatialNode.positionY.value = t);
			}
			this.hasEnded ? (n.prototype.stop.call(this), this.stopAndRemoveBufferSource(), this.emit(i.COMPLETE, this)) : this.hasLooped && (this.hasLooped = !1, this.source = this.loopSource, this.loopSource = null, this.playTime = this.startTime = this.loopTime, this.rateUpdates.length = 0, this.rateUpdates.push({
				time: 0,
				rate: this.totalRate
			}), this.createAndStartLoopBufferSource(), this.emit(i.LOOPED, this));
		},
		destroy: function() {
			this.pendingRemove || (n.prototype.destroy.call(this), this.audioBuffer = null, this.stopAndRemoveBufferSource(), this.muteNode.disconnect(), this.muteNode = null, this.volumeNode.disconnect(), this.volumeNode = null, this.pannerNode &&= (this.pannerNode.disconnect(), null), this.spatialNode && (this.spatialNode.disconnect(), this.spatialNode = null, this.spatialSource = null), this.rateUpdates.length = 0, this.rateUpdates = null);
		},
		calculateRate: function() {
			n.prototype.calculateRate.call(this);
			var e = this.manager.context.currentTime;
			this.source && typeof this.totalRate == "number" && this.source.playbackRate.setValueAtTime(this.totalRate, e), this.isPlaying && (this.rateUpdates.push({
				time: Math.max(this.startTime, e) - this.playTime,
				rate: this.totalRate
			}), this.loopSource && (this.stopAndRemoveLoopBufferSource(), this.createAndStartLoopBufferSource()));
		},
		getCurrentTime: function() {
			for (var e = 0, t = 0; t < this.rateUpdates.length; t++) {
				var n = 0;
				n = t < this.rateUpdates.length - 1 ? this.rateUpdates[t + 1].time : this.manager.context.currentTime - this.playTime, e += (n - this.rateUpdates[t].time) * this.rateUpdates[t].rate;
			}
			return e;
		},
		getLoopTime: function() {
			for (var e = 0, t = 0; t < this.rateUpdates.length - 1; t++) e += (this.rateUpdates[t + 1].time - this.rateUpdates[t].time) * this.rateUpdates[t].rate;
			var n = this.rateUpdates[this.rateUpdates.length - 1];
			return this.playTime + n.time + (this.duration - e) / n.rate;
		},
		rate: {
			get: function() {
				return this.currentConfig.rate;
			},
			set: function(e) {
				this.currentConfig.rate = e, this.calculateRate(), this.emit(i.RATE, this, e);
			}
		},
		setRate: function(e) {
			return this.rate = e, this;
		},
		detune: {
			get: function() {
				return this.currentConfig.detune;
			},
			set: function(e) {
				this.currentConfig.detune = e, this.calculateRate(), this.emit(i.DETUNE, this, e);
			}
		},
		setDetune: function(e) {
			return this.detune = e, this;
		},
		mute: {
			get: function() {
				return this.muteNode.gain.value === 0;
			},
			set: function(e) {
				this.currentConfig.mute = e, this.muteNode.gain.setValueAtTime(+!e, 0), this.emit(i.MUTE, this, e);
			}
		},
		setMute: function(e) {
			return this.mute = e, this;
		},
		volume: {
			get: function() {
				return this.volumeNode.gain.value;
			},
			set: function(e) {
				this.currentConfig.volume = e, this.volumeNode.gain.setValueAtTime(e, 0), this.emit(i.VOLUME, this, e);
			}
		},
		setVolume: function(e) {
			return this.volume = e, this;
		},
		seek: {
			get: function() {
				return this.isPlaying ? this.manager.context.currentTime < this.startTime ? this.startTime - this.playTime : this.getCurrentTime() : this.isPaused ? this.currentConfig.seek : 0;
			},
			set: function(e) {
				this.manager.context.currentTime < this.startTime || (this.isPlaying || this.isPaused) && (e = Math.min(Math.max(0, e), this.duration), this.currentConfig.seek = e, this.isPlaying && (this.stopAndRemoveBufferSource(), this.createAndStartBufferSource()), this.emit(i.SEEK, this, e));
			}
		},
		setSeek: function(e) {
			return this.seek = e, this;
		},
		loop: {
			get: function() {
				return this.currentConfig.loop;
			},
			set: function(e) {
				this.currentConfig.loop = e, this.isPlaying && (this.stopAndRemoveLoopBufferSource(), e && this.createAndStartLoopBufferSource()), this.emit(i.LOOP, this, e);
			}
		},
		setLoop: function(e) {
			return this.loop = e, this;
		},
		pan: {
			get: function() {
				return this.pannerNode ? this.pannerNode.pan.value : 0;
			},
			set: function(e) {
				this.currentConfig.pan = e, this.pannerNode && this.pannerNode.pan.setValueAtTime(e, this.manager.context.currentTime), this.emit(i.PAN, this, e);
			}
		},
		setPan: function(e) {
			return this.pan = e, this;
		}
	});
})), Ld = /* @__PURE__ */ e(((e, t) => {
	var n = Fd(), r = kd(), i = c(), a = Od(), o = B(), s = Id(), l = V();
	t.exports = new i({
		Extends: r,
		initialize: function(e) {
			this.context = this.createAudioContext(e), this.masterMuteNode = this.context.createGain(), this.masterVolumeNode = this.context.createGain(), this.masterMuteNode.connect(this.masterVolumeNode), this.masterVolumeNode.connect(this.context.destination), this.destination = this.masterMuteNode, this.locked = this.context.state === "suspended", r.call(this, e), this.locked && (e.isBooted ? this.unlock() : e.events.once(o.BOOT, this.unlock, this)), e.events.on(o.VISIBLE, this.onGameVisible, this);
		},
		onGameVisible: function() {
			var e = this.context;
			window.setTimeout(function() {
				e && (e.suspend(), e.resume());
			}, 100);
		},
		createAudioContext: function(e) {
			var t = e.config.audio;
			if (t.context) return t.context.resume(), t.context;
			if (window.hasOwnProperty("AudioContext")) return new AudioContext();
			if (window.hasOwnProperty("webkitAudioContext")) return new window.webkitAudioContext();
		},
		setAudioContext: function(e) {
			return this.context && this.context.close(), this.masterMuteNode && this.masterMuteNode.disconnect(), this.masterVolumeNode && this.masterVolumeNode.disconnect(), this.context = e, this.masterMuteNode = e.createGain(), this.masterVolumeNode = e.createGain(), this.masterMuteNode.connect(this.masterVolumeNode), this.masterVolumeNode.connect(e.destination), this.destination = this.masterMuteNode, this;
		},
		add: function(e, t) {
			var n = new s(this, e, t);
			return this.sounds.push(n), n;
		},
		decodeAudio: function(e, t) {
			for (var r = Array.isArray(e) ? e : [{
				key: e,
				data: t
			}], i = this.game.cache.audio, o = r.length, s = 0; s < r.length; s++) {
				var c = r[s], l = c.key, u = c.data;
				typeof u == "string" && (u = n(u));
				var d = function(e, t) {
					i.add(e, t), this.emit(a.DECODED, e), o--, o === 0 && this.emit(a.DECODED_ALL);
				}.bind(this, l), f = function(e, t) {
					console.error("Error decoding audio: " + e + " - ", t ? t.message : ""), o--, o === 0 && this.emit(a.DECODED_ALL);
				}.bind(this, l);
				this.context.decodeAudioData(u, d, f);
			}
		},
		setListenerPosition: function(e, t) {
			return e === void 0 && (e = this.game.scale.width / 2), t === void 0 && (t = this.game.scale.height / 2), this.listenerPosition.set(e, t), this;
		},
		unlock: function() {
			var e = this, t = document.body, n = function n() {
				if (e.context && t) {
					var r = t.removeEventListener.bind(t);
					e.context.resume().then(function() {
						r("touchstart", n), r("touchend", n), r("mousedown", n), r("mouseup", n), r("keydown", n), e.unlocked = !0;
					}, function() {
						r("touchstart", n), r("touchend", n), r("mousedown", n), r("mouseup", n), r("keydown", n);
					});
				}
			};
			t && (t.addEventListener("touchstart", n, !1), t.addEventListener("touchend", n, !1), t.addEventListener("mousedown", n, !1), t.addEventListener("mouseup", n, !1), t.addEventListener("keydown", n, !1));
		},
		onBlur: function() {
			this.locked || this.context.suspend();
		},
		onFocus: function() {
			var e = this.context;
			e && !this.locked && (e.state === "suspended" || e.state === "interrupted") && e.resume();
		},
		update: function(e, t) {
			var n = this.context.listener, i = l(this.listenerPosition, "x", null), a = l(this.listenerPosition, "y", null);
			if (n && n.positionX !== void 0) i && i !== this._spatialx && (this._spatialx = n.positionX.value = i), a && a !== this._spatialy && (this._spatialy = n.positionY.value = a);
			else if (n) {
				i && i !== this._spatialx && (this._spatialx = i), a && a !== this._spatialy && (this._spatialy = a);
				var o = l(n, "z", 0);
				n.setPosition(this._spatialx || 0, this._spatialy || 0, o);
			}
			r.prototype.update.call(this, e, t), this.gameLostFocus || this.onFocus();
		},
		destroy: function() {
			if (this.destination = null, this.masterVolumeNode.disconnect(), this.masterVolumeNode = null, this.masterMuteNode.disconnect(), this.masterMuteNode = null, this.game.config.audio.context) this.context.suspend();
			else {
				var e = this;
				this.context.close().then(function() {
					e.context = null;
				});
			}
			this.game.events.off(o.VISIBLE, this.onGameVisible, this), r.prototype.destroy.call(this);
		},
		setMute: function(e) {
			return this.mute = e, this;
		},
		mute: {
			get: function() {
				return this.masterMuteNode.gain.value === 0;
			},
			set: function(e) {
				this.masterMuteNode.gain.setValueAtTime(+!e, 0), this.emit(a.GLOBAL_MUTE, this, e);
			}
		},
		setVolume: function(e) {
			return this.volume = e, this;
		},
		volume: {
			get: function() {
				return this.masterVolumeNode.gain.value;
			},
			set: function(e) {
				this.masterVolumeNode.gain.setValueAtTime(e, 0), this.emit(a.GLOBAL_VOLUME, this, e);
			}
		}
	});
})), Rd = /* @__PURE__ */ e(((e, t) => {
	var n = Md(), r = Pd(), i = Ld();
	t.exports = { create: function(e) {
		var t = e.config.audio, a = e.device.audio;
		return t.noAudio || !a.webAudio && !a.audioData ? new r(e) : a.webAudio && !t.disableWebAudio ? new i(e) : new n(e);
	} };
})), zd = /* @__PURE__ */ e(((e, t) => {
	var n = Oc(), r = oe(), i = me(), a = ft(), o = c(), s = vo(), l = Uc(), u = fc(), d = wc(), f = pc(), p = yt(), m = kc(), h = D(), g = B(), _ = Ul(), v = q(), y = Gl(), b = ql(), x = hu(), S = Io(), C = rd(), w = hc(), T = gc(), E = Rd();
	t.exports = new o({
		initialize: function(e) {
			this.config = new s(e), this.renderer = null, this.domContainer = null, this.canvas = null, this.context = null, this.isBooted = !1, this.isRunning = !1, this.events = new h(), this.anims = new r(this), this.textures = new C(this), this.cache = new i(this), this.registry = new d(this, new h()), this.input = new _(this, this.config), this.scene = new x(this, this.config.sceneConfig), this.device = p, this.scale = new b(this, this.config), this.sound = null, this.sound = E.create(this), this.loop = new w(this, this.config.fps), this.plugins = new y(this, this.config), this.pendingDestroy = !1, this.removeCanvas = !1, this.noReturn = !1, this.hasFocus = !1, this.isPaused = !1, m(this.boot.bind(this));
		},
		boot: function() {
			v.hasCore("EventEmitter") ? (this.isBooted = !0, this.config.preBoot(this), this.scale.preBoot(), u(this), l(this), f(this), n(this.canvas, this.config.parent), this.textures.once(S.READY, this.texturesReady, this), this.events.emit(g.BOOT)) : console.warn("Aborting. Core Plugins missing.");
		},
		texturesReady: function() {
			this.events.emit(g.READY), this.start();
		},
		start: function() {
			this.isRunning = !0, this.config.postBoot(this), this.renderer ? this.loop.start(this.step.bind(this)) : this.loop.start(this.headlessStep.bind(this)), T(this);
			var e = this.events;
			e.on(g.HIDDEN, this.onHidden, this), e.on(g.VISIBLE, this.onVisible, this), e.on(g.BLUR, this.onBlur, this), e.on(g.FOCUS, this.onFocus, this);
		},
		step: function(e, t) {
			if (this.pendingDestroy) return this.runDestroy();
			if (!this.isPaused) {
				var n = this.events;
				n.emit(g.PRE_STEP, e, t), n.emit(g.STEP, e, t), this.scene.update(e, t), n.emit(g.POST_STEP, e, t);
				var r = this.renderer;
				r.preRender(), n.emit(g.PRE_RENDER, r, e, t), this.scene.render(r), r.postRender(), n.emit(g.POST_RENDER, r, e, t);
			}
		},
		headlessStep: function(e, t) {
			if (this.pendingDestroy) return this.runDestroy();
			if (!this.isPaused) {
				var n = this.events;
				n.emit(g.PRE_STEP, e, t), n.emit(g.STEP, e, t), this.scene.update(e, t), n.emit(g.POST_STEP, e, t), this.scene.isProcessing = !1, n.emit(g.PRE_RENDER, null, e, t), n.emit(g.POST_RENDER, null, e, t);
			}
		},
		onHidden: function() {
			this.loop.pause(), this.events.emit(g.PAUSE);
		},
		pause: function() {
			var e = this.isPaused;
			this.isPaused = !0, e || this.events.emit(g.PAUSE);
		},
		onVisible: function() {
			this.loop.resume(), this.events.emit(g.RESUME, this.loop.pauseDuration);
		},
		resume: function() {
			var e = this.isPaused;
			this.isPaused = !1, e && this.events.emit(g.RESUME, 0);
		},
		onBlur: function() {
			this.hasFocus = !1, this.loop.blur();
		},
		onFocus: function() {
			this.hasFocus = !0, this.loop.focus();
		},
		getFrame: function() {
			return this.loop.frame;
		},
		getTime: function() {
			return this.loop.now;
		},
		destroy: function(e, t) {
			t === void 0 && (t = !1), this.pendingDestroy = !0, this.removeCanvas = e, this.noReturn = t;
		},
		runDestroy: function() {
			this.scene.destroy(), this.events.emit(g.DESTROY), this.events.removeAllListeners(), this.renderer && this.renderer.destroy(), this.removeCanvas && this.canvas && (a.remove(this.canvas), this.canvas.parentNode && this.canvas.parentNode.removeChild(this.canvas)), this.domContainer && this.domContainer.parentNode && this.domContainer.parentNode.removeChild(this.domContainer), this.loop.destroy(), this.pendingDestroy = !1;
		}
	});
})), Bd = /* @__PURE__ */ e(((e, t) => {
	var n = St(), r = c(), i = X(), a = bt();
	t.exports = new r({
		initialize: function(e) {
			this.parent = e, this.list = [], this.position = 0, this.addCallback = i, this.removeCallback = i, this._sortKey = "";
		},
		add: function(e, t) {
			return t ? n.Add(this.list, e) : n.Add(this.list, e, 0, this.addCallback, this);
		},
		addAt: function(e, t, r) {
			return r ? n.AddAt(this.list, e, t) : n.AddAt(this.list, e, t, 0, this.addCallback, this);
		},
		getAt: function(e) {
			return this.list[e];
		},
		getIndex: function(e) {
			return this.list.indexOf(e);
		},
		sort: function(e, t) {
			return e && (t === void 0 && (t = function(t, n) {
				return t[e] - n[e];
			}), a(this.list, t)), this;
		},
		getByName: function(e) {
			return n.GetFirst(this.list, "name", e);
		},
		getRandom: function(e, t) {
			return n.GetRandom(this.list, e, t);
		},
		getFirst: function(e, t, r, i) {
			return n.GetFirst(this.list, e, t, r, i);
		},
		getAll: function(e, t, r, i) {
			return n.GetAll(this.list, e, t, r, i);
		},
		count: function(e, t) {
			return n.CountAllMatching(this.list, e, t);
		},
		swap: function(e, t) {
			n.Swap(this.list, e, t);
		},
		moveTo: function(e, t) {
			return n.MoveTo(this.list, e, t);
		},
		moveAbove: function(e, t) {
			return n.MoveAbove(this.list, e, t);
		},
		moveBelow: function(e, t) {
			return n.MoveBelow(this.list, e, t);
		},
		remove: function(e, t) {
			return t ? n.Remove(this.list, e) : n.Remove(this.list, e, this.removeCallback, this);
		},
		removeAt: function(e, t) {
			return t ? n.RemoveAt(this.list, e) : n.RemoveAt(this.list, e, this.removeCallback, this);
		},
		removeBetween: function(e, t, r) {
			return r ? n.RemoveBetween(this.list, e, t) : n.RemoveBetween(this.list, e, t, this.removeCallback, this);
		},
		removeAll: function(e) {
			for (var t = this.list.length; t--;) this.remove(this.list[t], e);
			return this;
		},
		bringToTop: function(e) {
			return n.BringToTop(this.list, e);
		},
		sendToBack: function(e) {
			return n.SendToBack(this.list, e);
		},
		moveUp: function(e) {
			return n.MoveUp(this.list, e), e;
		},
		moveDown: function(e) {
			return n.MoveDown(this.list, e), e;
		},
		reverse: function() {
			return this.list.reverse(), this;
		},
		shuffle: function() {
			return n.Shuffle(this.list), this;
		},
		replace: function(e, t) {
			return n.Replace(this.list, e, t);
		},
		exists: function(e) {
			return this.list.indexOf(e) > -1;
		},
		setAll: function(e, t, r, i) {
			return n.SetAll(this.list, e, t, r, i), this;
		},
		each: function(e, t) {
			for (var n = [null], r = 2; r < arguments.length; r++) n.push(arguments[r]);
			for (r = 0; r < this.list.length; r++) n[0] = this.list[r], e.apply(t, n);
		},
		shutdown: function() {
			this.removeAll(), this.list = [];
		},
		destroy: function() {
			this.removeAll(), this.parent = null, this.addCallback = null, this.removeCallback = null;
		},
		length: { get: function() {
			return this.list.length;
		} },
		first: { get: function() {
			return this.position = 0, this.list.length > 0 ? this.list[0] : null;
		} },
		last: { get: function() {
			return this.list.length > 0 ? (this.position = this.list.length - 1, this.list[this.position]) : null;
		} },
		next: { get: function() {
			return this.position < this.list.length ? (this.position++, this.list[this.position]) : null;
		} },
		previous: { get: function() {
			return this.position > 0 ? (this.position--, this.list[this.position]) : null;
		} }
	});
})), Vd = /* @__PURE__ */ e(((e, t) => {
	var n = c(), r = Bd(), i = q(), a = Bu(), o = J(), s = bt(), l = new n({
		Extends: r,
		initialize: function(e) {
			r.call(this, e), this.sortChildrenFlag = !1, this.scene = e, this.systems = e.sys, this.events = e.sys.events, this.addCallback = this.addChildCallback, this.removeCallback = this.removeChildCallback, this.events.once(o.BOOT, this.boot, this), this.events.on(o.START, this.start, this);
		},
		boot: function() {
			this.events.once(o.DESTROY, this.destroy, this);
		},
		addChildCallback: function(e) {
			e.displayList && e.displayList !== this && e.removeFromDisplayList(), e.parentContainer && e.parentContainer.remove(e), e.displayList || (this.queueDepthSort(), e.displayList = this, e.emit(a.ADDED_TO_SCENE, e, this.scene), this.events.emit(o.ADDED_TO_SCENE, e, this.scene));
		},
		removeChildCallback: function(e) {
			this.queueDepthSort(), e.displayList = null, e.emit(a.REMOVED_FROM_SCENE, e, this.scene), this.events.emit(o.REMOVED_FROM_SCENE, e, this.scene);
		},
		start: function() {
			this.events.once(o.SHUTDOWN, this.shutdown, this);
		},
		queueDepthSort: function() {
			this.sortChildrenFlag = !0;
		},
		depthSort: function() {
			this.sortChildrenFlag &&= (s(this.list, this.sortByDepth), !1);
		},
		sortByDepth: function(e, t) {
			return e._depth - t._depth;
		},
		getChildren: function() {
			return this.list;
		},
		shutdown: function() {
			for (var e = this.list, t = e.length; t--;) e[t] && e[t].destroy(!0);
			e.length = 0, this.events.off(o.SHUTDOWN, this.shutdown, this);
		},
		destroy: function() {
			this.shutdown(), this.events.off(o.START, this.start, this), this.scene = null, this.systems = null, this.events = null;
		}
	});
	i.register("DisplayList", l, "displayList"), t.exports = l;
})), Hd = /* @__PURE__ */ e(((e, t) => {
	t.exports = "add";
})), Ud = /* @__PURE__ */ e(((e, t) => {
	t.exports = "remove";
})), Wd = /* @__PURE__ */ e(((e, t) => {
	t.exports = {
		PROCESS_QUEUE_ADD: Hd(),
		PROCESS_QUEUE_REMOVE: Ud()
	};
})), Gd = /* @__PURE__ */ e(((e, t) => {
	var n = c(), r = D(), i = Wd();
	t.exports = new n({
		Extends: r,
		initialize: function() {
			r.call(this), this._pending = [], this._active = [], this._destroy = [], this._toProcess = 0, this.checkQueue = !1;
		},
		isActive: function(e) {
			return this._active.indexOf(e) > -1;
		},
		isPending: function(e) {
			return this._toProcess > 0 && this._pending.indexOf(e) > -1;
		},
		isDestroying: function(e) {
			return this._destroy.indexOf(e) > -1;
		},
		add: function(e) {
			return this.checkQueue && this.isActive(e) && !this.isDestroying(e) || this.isPending(e) || (this._pending.push(e), this._toProcess++), e;
		},
		remove: function(e) {
			if (this.isPending(e)) {
				var t = this._pending, n = t.indexOf(e);
				n !== -1 && t.splice(n, 1);
			} else this.isActive(e) && (this._destroy.push(e), this._toProcess++);
			return e;
		},
		removeAll: function() {
			for (var e = this._active, t = this._destroy, n = e.length; n--;) t.push(e[n]), this._toProcess++;
			return this;
		},
		update: function() {
			if (this._toProcess === 0) return this._active;
			for (var e = this._destroy, t = this._active, n = 0, r; n < e.length; n++) {
				r = e[n];
				var a = t.indexOf(r);
				a !== -1 && (t.splice(a, 1), this.emit(i.PROCESS_QUEUE_REMOVE, r));
			}
			for (e.length = 0, e = this._pending, n = 0; n < e.length; n++) r = e[n], (!this.checkQueue || this.checkQueue && t.indexOf(r) === -1) && (t.push(r), this.emit(i.PROCESS_QUEUE_ADD, r));
			return e.length = 0, this._toProcess = 0, t;
		},
		getActive: function() {
			return this._active;
		},
		length: { get: function() {
			return this._active.length;
		} },
		destroy: function() {
			this._toProcess = 0, this._pending = [], this._active = [], this._destroy = [];
		}
	});
})), Kd = /* @__PURE__ */ e(((e, t) => {
	var n = c(), r = Gd(), i = q(), a = J(), o = new n({
		Extends: r,
		initialize: function(e) {
			r.call(this), this.checkQueue = !0, this.scene = e, this.systems = e.sys, e.sys.events.once(a.BOOT, this.boot, this), e.sys.events.on(a.START, this.start, this);
		},
		boot: function() {
			this.systems.events.once(a.DESTROY, this.destroy, this);
		},
		start: function() {
			var e = this.systems.events;
			e.on(a.PRE_UPDATE, this.update, this), e.on(a.UPDATE, this.sceneUpdate, this), e.once(a.SHUTDOWN, this.shutdown, this);
		},
		sceneUpdate: function(e, t) {
			for (var n = this._active, r = n.length, i = 0; i < r; i++) {
				var a = n[i];
				a.active && a.preUpdate.call(a, e, t);
			}
		},
		shutdown: function() {
			for (var e = this._active.length; e--;) this._active[e].destroy(!0);
			for (e = this._pending.length; e--;) this._pending[e].destroy(!0);
			for (e = this._destroy.length; e--;) this._destroy[e].destroy(!0);
			this._toProcess = 0, this._pending = [], this._active = [], this._destroy = [], this.removeAllListeners();
			var t = this.systems.events;
			t.off(a.PRE_UPDATE, this.update, this), t.off(a.UPDATE, this.sceneUpdate, this), t.off(a.SHUTDOWN, this.shutdown, this);
		},
		destroy: function() {
			this.shutdown(), this.systems.events.off(a.START, this.start, this), this.scene = null, this.systems = null;
		}
	});
	i.register("UpdateList", o, "updateList"), t.exports = o;
})), qd = /* @__PURE__ */ e(((e, t) => {
	var n = go(), r = C();
	t.exports = function(e, t, i) {
		var a = r(e, t, null);
		if (a === null) return i;
		if (Array.isArray(a)) return n.RND.pick(a);
		if (typeof a == "object") {
			if (a.hasOwnProperty("randInt")) return n.RND.integerInRange(a.randInt[0], a.randInt[1]);
			if (a.hasOwnProperty("randFloat")) return n.RND.realInRange(a.randFloat[0], a.randFloat[1]);
		} else if (typeof a == "function") return a(t);
		return a;
	};
})), Jd = /* @__PURE__ */ e(((e, t) => {
	var r = n(), i = qd();
	t.exports = function(e, t, n) {
		t.x = i(n, "x", 0), t.y = i(n, "y", 0), t.depth = i(n, "depth", 0), t.flipX = i(n, "flipX", !1), t.flipY = i(n, "flipY", !1);
		var a = i(n, "scale", null);
		typeof a == "number" ? t.setScale(a) : a !== null && (t.scaleX = i(a, "x", 1), t.scaleY = i(a, "y", 1));
		var o = i(n, "scrollFactor", null);
		typeof o == "number" ? t.setScrollFactor(o) : o !== null && (t.scrollFactorX = i(o, "x", 1), t.scrollFactorY = i(o, "y", 1)), t.rotation = i(n, "rotation", 0);
		var s = i(n, "angle", null);
		s !== null && (t.angle = s), t.alpha = i(n, "alpha", 1);
		var c = i(n, "origin", null);
		if (typeof c == "number") t.setOrigin(c);
		else if (c !== null) {
			var l = i(c, "x", .5), u = i(c, "y", .5);
			t.setOrigin(l, u);
		}
		return t.blendMode = i(n, "blendMode", r.NORMAL), t.visible = i(n, "visible", !0), i(n, "add", !0) && e.sys.displayList.add(t), t.preUpdate && e.sys.updateList.add(t), t;
	};
})), Yd = /* @__PURE__ */ e(((e, t) => {
	var n = qd();
	t.exports = function(e, t) {
		var r = n(t, "anims", null);
		if (r === null) return e;
		if (typeof r == "string") e.anims.play(r);
		else if (typeof r == "object") {
			var i = e.anims, a = n(r, "key", void 0);
			if (a) {
				var o = n(r, "startFrame", void 0), s = n(r, "delay", 0), c = n(r, "repeat", 0), l = n(r, "repeatDelay", 0), u = n(r, "yoyo", !1), d = n(r, "play", !1), f = n(r, "delayedPlay", 0), p = {
					key: a,
					delay: s,
					repeat: c,
					repeatDelay: l,
					yoyo: u,
					startFrame: o
				};
				d ? i.play(p) : f > 0 ? i.playAfterDelay(p, f) : i.load(p);
			}
		}
		return e;
	};
})), Xd = /* @__PURE__ */ e(((e, t) => {
	t.exports = {
		ARC: 0,
		BEGIN_PATH: 1,
		CLOSE_PATH: 2,
		FILL_RECT: 3,
		LINE_TO: 4,
		MOVE_TO: 5,
		LINE_STYLE: 6,
		FILL_STYLE: 7,
		FILL_PATH: 8,
		STROKE_PATH: 9,
		FILL_TRIANGLE: 10,
		STROKE_TRIANGLE: 11,
		SAVE: 14,
		RESTORE: 15,
		TRANSLATE: 16,
		SCALE: 17,
		ROTATE: 18,
		GRADIENT_FILL_STYLE: 21,
		GRADIENT_LINE_STYLE: 22
	};
})), Zd = /* @__PURE__ */ e(((e, t) => {
	t.exports = function(e, t, n) {
		if (e.width <= 0 || e.height <= 0) return !1;
		var r = (t - e.x) / e.width, i = (n - e.y) / e.height;
		return r *= r, i *= i, r + i < .25;
	};
})), Qd = /* @__PURE__ */ e(((e, t) => {
	var n = G();
	t.exports = function(e, t, r) {
		r === void 0 && (r = new n());
		var i = e.width / 2, a = e.height / 2;
		return r.x = e.x + i * Math.cos(t), r.y = e.y + a * Math.sin(t), r;
	};
})), $d = /* @__PURE__ */ e(((e, t) => {
	var n = Qd(), r = Ga(), i = H(), a = G();
	t.exports = function(e, t, o) {
		return o === void 0 && (o = new a()), n(e, r(t, 0, i.PI2), o);
	};
})), ef = /* @__PURE__ */ e(((e, t) => {
	t.exports = function(e) {
		var t = e.width / 2, n = e.height / 2, r = (t - n) ** 2 / (t + n) ** 2;
		return Math.PI * (t + n) * (1 + 3 * r / (10 + Math.sqrt(4 - 3 * r)));
	};
})), tf = /* @__PURE__ */ e(((e, t) => {
	var n = ef(), r = Qd(), i = Ga(), a = H();
	t.exports = function(e, t, o, s) {
		s === void 0 && (s = []), !t && o > 0 && (t = n(e) / o);
		for (var c = 0; c < t; c++) {
			var l = i(c / t, 0, a.PI2);
			s.push(r(e, l));
		}
		return s;
	};
})), nf = /* @__PURE__ */ e(((e, t) => {
	var n = G();
	t.exports = function(e, t) {
		t === void 0 && (t = new n());
		var r = Math.random() * Math.PI * 2, i = Math.sqrt(Math.random());
		return t.x = e.x + i * Math.cos(r) * e.width / 2, t.y = e.y + i * Math.sin(r) * e.height / 2, t;
	};
})), rf = /* @__PURE__ */ e(((e, t) => {
	var n = c(), r = Zd(), i = $d(), a = tf(), o = Wt(), s = nf();
	t.exports = new n({
		initialize: function(e, t, n, r) {
			e === void 0 && (e = 0), t === void 0 && (t = 0), n === void 0 && (n = 0), r === void 0 && (r = 0), this.type = o.ELLIPSE, this.x = e, this.y = t, this.width = n, this.height = r;
		},
		contains: function(e, t) {
			return r(this, e, t);
		},
		getPoint: function(e, t) {
			return i(this, e, t);
		},
		getPoints: function(e, t, n) {
			return a(this, e, t, n);
		},
		getRandomPoint: function(e) {
			return s(this, e);
		},
		setTo: function(e, t, n, r) {
			return this.x = e, this.y = t, this.width = n, this.height = r, this;
		},
		setEmpty: function() {
			return this.width = 0, this.height = 0, this;
		},
		setPosition: function(e, t) {
			return t === void 0 && (t = e), this.x = e, this.y = t, this;
		},
		setSize: function(e, t) {
			return t === void 0 && (t = e), this.width = e, this.height = t, this;
		},
		isEmpty: function() {
			return this.width <= 0 || this.height <= 0;
		},
		getMinorRadius: function() {
			return Math.min(this.width, this.height) / 2;
		},
		getMajorRadius: function() {
			return Math.max(this.width, this.height) / 2;
		},
		left: {
			get: function() {
				return this.x - this.width / 2;
			},
			set: function(e) {
				this.x = e + this.width / 2;
			}
		},
		right: {
			get: function() {
				return this.x + this.width / 2;
			},
			set: function(e) {
				this.x = e - this.width / 2;
			}
		},
		top: {
			get: function() {
				return this.y - this.height / 2;
			},
			set: function(e) {
				this.y = e + this.height / 2;
			}
		},
		bottom: {
			get: function() {
				return this.y + this.height / 2;
			},
			set: function(e) {
				this.y = e - this.height / 2;
			}
		}
	});
})), af = /* @__PURE__ */ e(((e, t) => {
	var n = Wn(), r = new n(), i = new n(), a = new n(), o = {
		camera: r,
		sprite: i,
		calc: a
	};
	t.exports = function(e, t, n) {
		var s = r, c = i, l = a;
		return c.applyITRS(e.x, e.y, e.rotation, e.scaleX, e.scaleY), s.copyFrom(t.matrix), n ? (s.multiplyWithOffset(n, -t.scrollX * e.scrollFactorX, -t.scrollY * e.scrollFactorY), c.e = e.x, c.f = e.y) : (c.e -= t.scrollX * e.scrollFactorX, c.f -= t.scrollY * e.scrollFactorY), s.multiply(c, l), o;
	};
})), of = /* @__PURE__ */ e(((e, t) => {
	var n = Xd(), r = af(), i = Wn(), a = Z(), o = function(e, t, n) {
		this.x = e, this.y = t, this.width = n;
	}, s = function(e, t, n) {
		this.points = [], this.pointsLength = 1, this.points[0] = new o(e, t, n);
	}, c = [], l = new i();
	t.exports = function(e, t, i, u) {
		if (t.commandBuffer.length !== 0) {
			i.addToRenderList(t);
			var d = e.pipelines.set(t.pipeline, t);
			e.pipelines.preBatch(t);
			for (var f = r(t, i, u).calc, p = l.loadIdentity(), m = t.commandBuffer, h = i.alpha * t.alpha, g = 1, _ = d.fillTint, v = d.strokeTint, y = 0, b = 0, x = 0, S = .01, C = Math.PI * 2, w, T = [], E = 0, D = !0, O = null, k = a.getTintAppendFloatAlpha, A = 0; A < m.length; A++) switch (w = m[A], w) {
				case n.BEGIN_PATH:
					T.length = 0, O = null, D = !0;
					break;
				case n.CLOSE_PATH:
					D = !1, O && O.points.length && O.points.push(O.points[0]);
					break;
				case n.FILL_PATH:
					for (E = 0; E < T.length; E++) d.batchFillPath(T[E].points, p, f);
					break;
				case n.STROKE_PATH:
					for (E = 0; E < T.length; E++) d.batchStrokePath(T[E].points, g, D, p, f);
					break;
				case n.LINE_STYLE:
					g = m[++A];
					var j = m[++A], M = k(j, m[++A] * h);
					v.TL = M, v.TR = M, v.BL = M, v.BR = M;
					break;
				case n.FILL_STYLE:
					var N = m[++A], P = k(N, m[++A] * h);
					_.TL = P, _.TR = P, _.BL = P, _.BR = P;
					break;
				case n.GRADIENT_FILL_STYLE:
					var F = m[++A] * h, ee = m[++A] * h, te = m[++A] * h, ne = m[++A] * h;
					_.TL = k(m[++A], F), _.TR = k(m[++A], ee), _.BL = k(m[++A], te), _.BR = k(m[++A], ne);
					break;
				case n.GRADIENT_LINE_STYLE:
					g = m[++A];
					var I = m[++A] * h;
					v.TL = k(m[++A], I), v.TR = k(m[++A], I), v.BL = k(m[++A], I), v.BR = k(m[++A], I);
					break;
				case n.ARC:
					var L = 0, R = m[++A], z = m[++A], re = m[++A], B = m[++A], V = m[++A], H = m[++A], ie = m[++A];
					for (V -= B, H ? V < -C ? V = -C : V > 0 && (V = -C + V % C) : V > C ? V = C : V < 0 && (V = C + V % C), O === null && (O = new s(R + Math.cos(B) * re, z + Math.sin(B) * re, g), T.push(O), L += S); L < 1 + ie;) x = V * L + B, y = R + Math.cos(x) * re, b = z + Math.sin(x) * re, O.points.push(new o(y, b, g)), L += S;
					x = V + B, y = R + Math.cos(x) * re, b = z + Math.sin(x) * re, O.points.push(new o(y, b, g));
					break;
				case n.FILL_RECT:
					d.batchFillRect(m[++A], m[++A], m[++A], m[++A], p, f);
					break;
				case n.FILL_TRIANGLE:
					d.batchFillTriangle(m[++A], m[++A], m[++A], m[++A], m[++A], m[++A], p, f);
					break;
				case n.STROKE_TRIANGLE:
					d.batchStrokeTriangle(m[++A], m[++A], m[++A], m[++A], m[++A], m[++A], g, p, f);
					break;
				case n.LINE_TO:
					O === null ? (O = new s(m[++A], m[++A], g), T.push(O)) : O.points.push(new o(m[++A], m[++A], g));
					break;
				case n.MOVE_TO:
					O = new s(m[++A], m[++A], g), T.push(O);
					break;
				case n.SAVE:
					c.push(p.copyToArray());
					break;
				case n.RESTORE:
					p.copyFromArray(c.pop());
					break;
				case n.TRANSLATE:
					R = m[++A], z = m[++A], p.translate(R, z);
					break;
				case n.SCALE:
					R = m[++A], z = m[++A], p.scale(R, z);
					break;
				case n.ROTATE: p.rotate(m[++A]);
			}
			e.pipelines.postBatch(t);
		}
	};
})), sf = /* @__PURE__ */ e(((e, t) => {
	var n = af();
	t.exports = function(e, t, r, i, a) {
		var o = i.alpha * r.alpha;
		if (o <= 0) return !1;
		var s = n(r, i, a).calc;
		return t.globalCompositeOperation = e.blendModes[r.blendMode], t.globalAlpha = o, t.save(), s.setToContext(t), t.imageSmoothingEnabled = r.frame ? !r.frame.source.scaleMode : e.antialias, !0;
	};
})), cf = /* @__PURE__ */ e(((e, t) => {
	var n = Xd(), r = sf();
	t.exports = function(e, t, i, a, o, s) {
		var c = t.commandBuffer, l = c.length, u = o || e.currentContext;
		if (l !== 0 && r(e, u, t, i, a)) {
			i.addToRenderList(t);
			var d = 1, f = 1, p = 0, m = 0, h = 1, g = 0, _ = 0, v = 0;
			u.beginPath();
			for (var y = 0; y < l; ++y) switch (c[y]) {
				case n.ARC:
					u.arc(c[y + 1], c[y + 2], c[y + 3], c[y + 4], c[y + 5], c[y + 6]), y += 7;
					break;
				case n.LINE_STYLE:
					h = c[y + 1], p = c[y + 2], d = c[y + 3], g = (p & 16711680) >>> 16, _ = (p & 65280) >>> 8, v = p & 255, u.strokeStyle = "rgba(" + g + "," + _ + "," + v + "," + d + ")", u.lineWidth = h, y += 3;
					break;
				case n.FILL_STYLE:
					m = c[y + 1], f = c[y + 2], g = (m & 16711680) >>> 16, _ = (m & 65280) >>> 8, v = m & 255, u.fillStyle = "rgba(" + g + "," + _ + "," + v + "," + f + ")", y += 2;
					break;
				case n.BEGIN_PATH:
					u.beginPath();
					break;
				case n.CLOSE_PATH:
					u.closePath();
					break;
				case n.FILL_PATH:
					s || u.fill();
					break;
				case n.STROKE_PATH:
					s || u.stroke();
					break;
				case n.FILL_RECT:
					s ? u.rect(c[y + 1], c[y + 2], c[y + 3], c[y + 4]) : u.fillRect(c[y + 1], c[y + 2], c[y + 3], c[y + 4]), y += 4;
					break;
				case n.FILL_TRIANGLE:
					u.beginPath(), u.moveTo(c[y + 1], c[y + 2]), u.lineTo(c[y + 3], c[y + 4]), u.lineTo(c[y + 5], c[y + 6]), u.closePath(), s || u.fill(), y += 6;
					break;
				case n.STROKE_TRIANGLE:
					u.beginPath(), u.moveTo(c[y + 1], c[y + 2]), u.lineTo(c[y + 3], c[y + 4]), u.lineTo(c[y + 5], c[y + 6]), u.closePath(), s || u.stroke(), y += 6;
					break;
				case n.LINE_TO:
					u.lineTo(c[y + 1], c[y + 2]), y += 2;
					break;
				case n.MOVE_TO:
					u.moveTo(c[y + 1], c[y + 2]), y += 2;
					break;
				case n.LINE_FX_TO:
					u.lineTo(c[y + 1], c[y + 2]), y += 5;
					break;
				case n.MOVE_FX_TO:
					u.moveTo(c[y + 1], c[y + 2]), y += 5;
					break;
				case n.SAVE:
					u.save();
					break;
				case n.RESTORE:
					u.restore();
					break;
				case n.TRANSLATE:
					u.translate(c[y + 1], c[y + 2]), y += 2;
					break;
				case n.SCALE:
					u.scale(c[y + 1], c[y + 2]), y += 2;
					break;
				case n.ROTATE:
					u.rotate(c[y + 1]), y += 1;
					break;
				case n.GRADIENT_FILL_STYLE:
					y += 5;
					break;
				case n.GRADIENT_LINE_STYLE: y += 6;
			}
			u.restore();
		}
	};
})), lf = /* @__PURE__ */ e(((e, t) => {
	var n = X(), r = n, i = n;
	r = of(), i = cf(), i = cf(), t.exports = {
		renderWebGL: r,
		renderCanvas: i
	};
})), uf = /* @__PURE__ */ e(((e, t) => {
	var n = Or(), r = c(), i = Xd(), a = Zn(), o = rf(), s = Vu(), l = V(), u = C(), d = H(), f = lf(), p = new r({
		Extends: s,
		Mixins: [
			a.AlphaSingle,
			a.BlendMode,
			a.Depth,
			a.Mask,
			a.Pipeline,
			a.PostPipeline,
			a.Transform,
			a.Visible,
			a.ScrollFactor,
			f
		],
		initialize: function(e, t) {
			var n = u(t, "x", 0), r = u(t, "y", 0);
			s.call(this, e, "Graphics"), this.setPosition(n, r), this.initPipeline(), this.initPostPipeline(), this.displayOriginX = 0, this.displayOriginY = 0, this.commandBuffer = [], this.defaultFillColor = -1, this.defaultFillAlpha = 1, this.defaultStrokeWidth = 1, this.defaultStrokeColor = -1, this.defaultStrokeAlpha = 1, this._lineWidth = 1, this.lineStyle(1, 0, 0), this.fillStyle(0, 0), this.setDefaultStyles(t);
		},
		setDefaultStyles: function(e) {
			return u(e, "lineStyle", null) && (this.defaultStrokeWidth = u(e, "lineStyle.width", 1), this.defaultStrokeColor = u(e, "lineStyle.color", 16777215), this.defaultStrokeAlpha = u(e, "lineStyle.alpha", 1), this.lineStyle(this.defaultStrokeWidth, this.defaultStrokeColor, this.defaultStrokeAlpha)), u(e, "fillStyle", null) && (this.defaultFillColor = u(e, "fillStyle.color", 16777215), this.defaultFillAlpha = u(e, "fillStyle.alpha", 1), this.fillStyle(this.defaultFillColor, this.defaultFillAlpha)), this;
		},
		lineStyle: function(e, t, n) {
			return n === void 0 && (n = 1), this.commandBuffer.push(i.LINE_STYLE, e, t, n), this._lineWidth = e, this;
		},
		fillStyle: function(e, t) {
			return t === void 0 && (t = 1), this.commandBuffer.push(i.FILL_STYLE, e, t), this;
		},
		fillGradientStyle: function(e, t, n, r, a, o, s, c) {
			return a === void 0 && (a = 1), o === void 0 && (o = a), s === void 0 && (s = a), c === void 0 && (c = a), this.commandBuffer.push(i.GRADIENT_FILL_STYLE, a, o, s, c, e, t, n, r), this;
		},
		lineGradientStyle: function(e, t, n, r, a, o) {
			return o === void 0 && (o = 1), this.commandBuffer.push(i.GRADIENT_LINE_STYLE, e, o, t, n, r, a), this;
		},
		beginPath: function() {
			return this.commandBuffer.push(i.BEGIN_PATH), this;
		},
		closePath: function() {
			return this.commandBuffer.push(i.CLOSE_PATH), this;
		},
		fillPath: function() {
			return this.commandBuffer.push(i.FILL_PATH), this;
		},
		fill: function() {
			return this.commandBuffer.push(i.FILL_PATH), this;
		},
		strokePath: function() {
			return this.commandBuffer.push(i.STROKE_PATH), this;
		},
		stroke: function() {
			return this.commandBuffer.push(i.STROKE_PATH), this;
		},
		fillCircleShape: function(e) {
			return this.fillCircle(e.x, e.y, e.radius);
		},
		strokeCircleShape: function(e) {
			return this.strokeCircle(e.x, e.y, e.radius);
		},
		fillCircle: function(e, t, n) {
			return this.beginPath(), this.arc(e, t, n, 0, d.PI2), this.fillPath(), this;
		},
		strokeCircle: function(e, t, n) {
			return this.beginPath(), this.arc(e, t, n, 0, d.PI2), this.strokePath(), this;
		},
		fillRectShape: function(e) {
			return this.fillRect(e.x, e.y, e.width, e.height);
		},
		strokeRectShape: function(e) {
			return this.strokeRect(e.x, e.y, e.width, e.height);
		},
		fillRect: function(e, t, n, r) {
			return this.commandBuffer.push(i.FILL_RECT, e, t, n, r), this;
		},
		strokeRect: function(e, t, n, r) {
			var i = this._lineWidth / 2, a = e - i, o = e + i;
			return this.beginPath(), this.moveTo(e, t), this.lineTo(e, t + r), this.strokePath(), this.beginPath(), this.moveTo(e + n, t), this.lineTo(e + n, t + r), this.strokePath(), this.beginPath(), this.moveTo(a, t), this.lineTo(o + n, t), this.strokePath(), this.beginPath(), this.moveTo(a, t + r), this.lineTo(o + n, t + r), this.strokePath(), this;
		},
		fillRoundedRect: function(e, t, n, r, i) {
			i === void 0 && (i = 20);
			var a = i, o = i, s = i, c = i;
			typeof i != "number" && (a = l(i, "tl", 20), o = l(i, "tr", 20), s = l(i, "bl", 20), c = l(i, "br", 20));
			var u = a >= 0, f = o >= 0, p = s >= 0, m = c >= 0;
			return a = Math.abs(a), o = Math.abs(o), s = Math.abs(s), c = Math.abs(c), this.beginPath(), this.moveTo(e + a, t), this.lineTo(e + n - o, t), f ? this.arc(e + n - o, t + o, o, -d.TAU, 0) : this.arc(e + n, t, o, Math.PI, d.TAU, !0), this.lineTo(e + n, t + r - c), m ? this.arc(e + n - c, t + r - c, c, 0, d.TAU) : this.arc(e + n, t + r, c, -d.TAU, Math.PI, !0), this.lineTo(e + s, t + r), p ? this.arc(e + s, t + r - s, s, d.TAU, Math.PI) : this.arc(e, t + r, s, 0, -d.TAU, !0), this.lineTo(e, t + a), u ? this.arc(e + a, t + a, a, -Math.PI, -d.TAU) : this.arc(e, t, a, d.TAU, 0, !0), this.fillPath(), this;
		},
		strokeRoundedRect: function(e, t, n, r, i) {
			i === void 0 && (i = 20);
			var a = i, o = i, s = i, c = i, u = Math.min(n, r) / 2;
			typeof i != "number" && (a = l(i, "tl", 20), o = l(i, "tr", 20), s = l(i, "bl", 20), c = l(i, "br", 20));
			var f = a >= 0, p = o >= 0, m = s >= 0, h = c >= 0;
			return a = Math.min(Math.abs(a), u), o = Math.min(Math.abs(o), u), s = Math.min(Math.abs(s), u), c = Math.min(Math.abs(c), u), this.beginPath(), this.moveTo(e + a, t), this.lineTo(e + n - o, t), this.moveTo(e + n - o, t), p ? this.arc(e + n - o, t + o, o, -d.TAU, 0) : this.arc(e + n, t, o, Math.PI, d.TAU, !0), this.lineTo(e + n, t + r - c), this.moveTo(e + n, t + r - c), h ? this.arc(e + n - c, t + r - c, c, 0, d.TAU) : this.arc(e + n, t + r, c, -d.TAU, Math.PI, !0), this.lineTo(e + s, t + r), this.moveTo(e + s, t + r), m ? this.arc(e + s, t + r - s, s, d.TAU, Math.PI) : this.arc(e, t + r, s, 0, -d.TAU, !0), this.lineTo(e, t + a), this.moveTo(e, t + a), f ? this.arc(e + a, t + a, a, -Math.PI, -d.TAU) : this.arc(e, t, a, d.TAU, 0, !0), this.strokePath(), this;
		},
		fillPointShape: function(e, t) {
			return this.fillPoint(e.x, e.y, t);
		},
		fillPoint: function(e, t, n) {
			return !n || n < 1 ? n = 1 : (e -= n / 2, t -= n / 2), this.commandBuffer.push(i.FILL_RECT, e, t, n, n), this;
		},
		fillTriangleShape: function(e) {
			return this.fillTriangle(e.x1, e.y1, e.x2, e.y2, e.x3, e.y3);
		},
		strokeTriangleShape: function(e) {
			return this.strokeTriangle(e.x1, e.y1, e.x2, e.y2, e.x3, e.y3);
		},
		fillTriangle: function(e, t, n, r, a, o) {
			return this.commandBuffer.push(i.FILL_TRIANGLE, e, t, n, r, a, o), this;
		},
		strokeTriangle: function(e, t, n, r, a, o) {
			return this.commandBuffer.push(i.STROKE_TRIANGLE, e, t, n, r, a, o), this;
		},
		strokeLineShape: function(e) {
			return this.lineBetween(e.x1, e.y1, e.x2, e.y2);
		},
		lineBetween: function(e, t, n, r) {
			return this.beginPath(), this.moveTo(e, t), this.lineTo(n, r), this.strokePath(), this;
		},
		lineTo: function(e, t) {
			return this.commandBuffer.push(i.LINE_TO, e, t), this;
		},
		moveTo: function(e, t) {
			return this.commandBuffer.push(i.MOVE_TO, e, t), this;
		},
		strokePoints: function(e, t, n, r) {
			t === void 0 && (t = !1), n === void 0 && (n = !1), r === void 0 && (r = e.length), this.beginPath(), this.moveTo(e[0].x, e[0].y);
			for (var i = 1; i < r; i++) this.lineTo(e[i].x, e[i].y);
			return t && this.lineTo(e[0].x, e[0].y), n && this.closePath(), this.strokePath(), this;
		},
		fillPoints: function(e, t, n, r) {
			t === void 0 && (t = !1), n === void 0 && (n = !1), r === void 0 && (r = e.length), this.beginPath(), this.moveTo(e[0].x, e[0].y);
			for (var i = 1; i < r; i++) this.lineTo(e[i].x, e[i].y);
			return t && this.lineTo(e[0].x, e[0].y), n && this.closePath(), this.fillPath(), this;
		},
		strokeEllipseShape: function(e, t) {
			t === void 0 && (t = 32);
			var n = e.getPoints(t);
			return this.strokePoints(n, !0);
		},
		strokeEllipse: function(e, t, n, r, i) {
			i === void 0 && (i = 32);
			var a = new o(e, t, n, r).getPoints(i);
			return this.strokePoints(a, !0);
		},
		fillEllipseShape: function(e, t) {
			t === void 0 && (t = 32);
			var n = e.getPoints(t);
			return this.fillPoints(n, !0);
		},
		fillEllipse: function(e, t, n, r, i) {
			i === void 0 && (i = 32);
			var a = new o(e, t, n, r).getPoints(i);
			return this.fillPoints(a, !0);
		},
		arc: function(e, t, n, r, a, o, s) {
			return o === void 0 && (o = !1), s === void 0 && (s = 0), this.commandBuffer.push(i.ARC, e, t, n, r, a, o, s), this;
		},
		slice: function(e, t, n, r, a, o, s) {
			return o === void 0 && (o = !1), s === void 0 && (s = 0), this.commandBuffer.push(i.BEGIN_PATH), this.commandBuffer.push(i.MOVE_TO, e, t), this.commandBuffer.push(i.ARC, e, t, n, r, a, o, s), this.commandBuffer.push(i.CLOSE_PATH), this;
		},
		save: function() {
			return this.commandBuffer.push(i.SAVE), this;
		},
		restore: function() {
			return this.commandBuffer.push(i.RESTORE), this;
		},
		translateCanvas: function(e, t) {
			return this.commandBuffer.push(i.TRANSLATE, e, t), this;
		},
		scaleCanvas: function(e, t) {
			return this.commandBuffer.push(i.SCALE, e, t), this;
		},
		rotateCanvas: function(e) {
			return this.commandBuffer.push(i.ROTATE, e), this;
		},
		clear: function() {
			return this.commandBuffer.length = 0, this.defaultFillColor > -1 && this.fillStyle(this.defaultFillColor, this.defaultFillAlpha), this.defaultStrokeColor > -1 && this.lineStyle(this.defaultStrokeWidth, this.defaultStrokeColor, this.defaultStrokeAlpha), this;
		},
		generateTexture: function(e, t, n) {
			var r = this.scene.sys, i = r.game.renderer;
			t === void 0 && (t = r.scale.width), n === void 0 && (n = r.scale.height), p.TargetCamera.setScene(this.scene), p.TargetCamera.setViewport(0, 0, t, n), p.TargetCamera.scrollX = this.x, p.TargetCamera.scrollY = this.y;
			var a, o, s = { willReadFrequently: !0 };
			if (typeof e == "string") {
				if (r.textures.exists(e)) {
					a = r.textures.get(e);
					var c = a.getSourceImage();
					c instanceof HTMLCanvasElement && (o = c.getContext("2d", s));
				} else a = r.textures.createCanvas(e, t, n), o = a.getSourceImage().getContext("2d", s);
			} else e instanceof HTMLCanvasElement && (o = e.getContext("2d", s));
			return o && (this.renderCanvas(i, this, p.TargetCamera, null, o, !1), a && a.refresh()), this;
		},
		preDestroy: function() {
			this.commandBuffer = [];
		}
	});
	p.TargetCamera = new n(), t.exports = p;
})), df = /* @__PURE__ */ e(((e, t) => {
	t.exports = function(e, t, n) {
		var r = t.list, i = r.length;
		if (i !== 0) {
			t.depthSort(), e.pipelines.preBatch(t);
			var a = t.blendMode !== -1;
			a || e.setBlendMode(0);
			for (var o = t.alpha, s = 0; s < i; s++) {
				var c = r[s];
				if (c.willRender(n)) {
					var l, u, d, f;
					if (c.alphaTopLeft !== void 0) l = c.alphaTopLeft, u = c.alphaTopRight, d = c.alphaBottomLeft, f = c.alphaBottomRight;
					else {
						var p = c.alpha;
						l = p, u = p, d = p, f = p;
					}
					!a && c.blendMode !== e.currentBlendMode && e.setBlendMode(c.blendMode);
					var m = c.mask;
					m && m.preRenderWebGL(e, c, n);
					var h = c.type;
					h !== e.currentType && (e.newType = !0, e.currentType = h), e.nextTypeMatch = s < i - 1 && r[s + 1].type === e.currentType, c.setAlpha(l * o, u * o, d * o, f * o), c.renderWebGL(e, c, n), c.setAlpha(l, u, d, f), m && m.postRenderWebGL(e, n), e.newType = !1;
				}
			}
			e.pipelines.postBatch(t);
		}
	};
})), ff = /* @__PURE__ */ e(((e, t) => {
	t.exports = function(e, t, n) {
		var r = t.list;
		if (r.length !== 0) {
			t.depthSort();
			var i = t.blendMode !== -1;
			i || e.setBlendMode(0);
			var a = t._alpha;
			t.mask && t.mask.preRenderCanvas(e, null, n);
			for (var o = 0; o < r.length; o++) {
				var s = r[o];
				if (s.willRender(n)) {
					var c = s.alpha;
					!i && s.blendMode !== e.currentBlendMode && e.setBlendMode(s.blendMode), s.setAlpha(c * a), s.renderCanvas(e, s, n), s.setAlpha(c);
				}
			}
			t.mask && t.mask.postRenderCanvas(e);
		}
	};
})), pf = /* @__PURE__ */ e(((e, t) => {
	var n = X(), r = n, i = n;
	r = df(), i = ff(), t.exports = {
		renderWebGL: r,
		renderCanvas: i
	};
})), mf = /* @__PURE__ */ e(((e, t) => {
	var r = n(), i = c(), a = Zn(), o = Un(), s = wc(), l = D(), u = Bu(), d = Bd(), f = pf(), p = J(), m = bt();
	t.exports = new i({
		Extends: d,
		Mixins: [
			a.AlphaSingle,
			a.BlendMode,
			a.Depth,
			a.Mask,
			a.PostPipeline,
			a.Visible,
			l,
			f
		],
		initialize: function(e, t) {
			d.call(this, e), l.call(this), this.scene = e, this.displayList = null, this.type = "Layer", this.state = 0, this.parentContainer = null, this.name = "", this.active = !0, this.tabIndex = -1, this.data = null, this.renderFlags = 15, this.cameraFilter = 0, this.input = null, this.body = null, this.ignoreDestroy = !1, this.systems = e.sys, this.events = e.sys.events, this.sortChildrenFlag = !1, this.addCallback = this.addChildCallback, this.removeCallback = this.removeChildCallback, this.initPostPipeline(), this.clearAlpha(), this.setBlendMode(r.SKIP_CHECK), t && this.add(t), e.sys.queueDepthSort();
		},
		setActive: function(e) {
			return this.active = e, this;
		},
		setName: function(e) {
			return this.name = e, this;
		},
		setState: function(e) {
			return this.state = e, this;
		},
		setDataEnabled: function() {
			return this.data ||= new s(this), this;
		},
		setData: function(e, t) {
			return this.data ||= new s(this), this.data.set(e, t), this;
		},
		incData: function(e, t) {
			return this.data ||= new s(this), this.data.inc(e, t), this;
		},
		toggleData: function(e) {
			return this.data ||= new s(this), this.data.toggle(e), this;
		},
		getData: function(e) {
			return this.data ||= new s(this), this.data.get(e);
		},
		setInteractive: function() {
			return this;
		},
		disableInteractive: function() {
			return this;
		},
		removeInteractive: function() {
			return this;
		},
		addedToScene: function() {},
		removedFromScene: function() {},
		update: function() {},
		toJSON: function() {
			return o(this);
		},
		willRender: function(e) {
			return !(this.renderFlags !== 15 || this.list.length === 0 || this.cameraFilter !== 0 && this.cameraFilter & e.id);
		},
		getIndexList: function() {
			for (var e = this, t = this.parentContainer, n = []; t && (n.unshift(t.getIndex(e)), e = t, t.parentContainer);) t = t.parentContainer;
			return n.unshift(this.displayList.getIndex(e)), n;
		},
		addChildCallback: function(e) {
			var t = e.displayList;
			t && t !== this && e.removeFromDisplayList(), e.displayList || (this.queueDepthSort(), e.displayList = this, e.emit(u.ADDED_TO_SCENE, e, this.scene), this.events.emit(p.ADDED_TO_SCENE, e, this.scene));
		},
		removeChildCallback: function(e) {
			this.queueDepthSort(), e.displayList = null, e.emit(u.REMOVED_FROM_SCENE, e, this.scene), this.events.emit(p.REMOVED_FROM_SCENE, e, this.scene);
		},
		queueDepthSort: function() {
			this.sortChildrenFlag = !0;
		},
		depthSort: function() {
			this.sortChildrenFlag &&= (m(this.list, this.sortByDepth), !1);
		},
		sortByDepth: function(e, t) {
			return e._depth - t._depth;
		},
		getChildren: function() {
			return this.list;
		},
		addToDisplayList: function(e) {
			return e === void 0 && (e = this.scene.sys.displayList), this.displayList && this.displayList !== e && this.removeFromDisplayList(), e.exists(this) || (this.displayList = e, e.add(this, !0), e.queueDepthSort(), this.emit(u.ADDED_TO_SCENE, this, this.scene), e.events.emit(p.ADDED_TO_SCENE, this, this.scene)), this;
		},
		removeFromDisplayList: function() {
			var e = this.displayList || this.scene.sys.displayList;
			return e.exists(this) && (e.remove(this, !0), e.queueDepthSort(), this.displayList = null, this.emit(u.REMOVED_FROM_SCENE, this, this.scene), e.events.emit(p.REMOVED_FROM_SCENE, this, this.scene)), this;
		},
		getDisplayList: function() {
			var e = null;
			return this.parentContainer ? e = this.parentContainer.list : this.displayList && (e = this.displayList.list), e;
		},
		destroy: function(e) {
			if (this.scene && !this.ignoreDestroy) {
				this.emit(u.DESTROY, this);
				for (var t = this.list; t.length;) t[0].destroy(e);
				this.removeAllListeners(), this.resetPostPipeline(!0), this.displayList && (this.displayList.remove(this, !0, !1), this.displayList.queueDepthSort()), this.data &&= (this.data.destroy(), void 0), this.active = !1, this.visible = !1, this.list = void 0, this.scene = void 0, this.displayList = void 0, this.systems = void 0, this.events = void 0;
			}
		}
	});
})), hf = /* @__PURE__ */ e(((e, t) => {
	t.exports = function(e, t, n, r) {
		n.addToRenderList(t), t.pipeline.batchSprite(t, n, r);
	};
})), gf = /* @__PURE__ */ e(((e, t) => {
	t.exports = function(e, t, n, r) {
		n.addToRenderList(t), e.batchSprite(t, t.frame, n, r);
	};
})), _f = /* @__PURE__ */ e(((e, t) => {
	var n = X(), r = n, i = n;
	r = hf(), i = gf(), t.exports = {
		renderWebGL: r,
		renderCanvas: i
	};
})), vf = /* @__PURE__ */ e(((e, t) => {
	var n = ce(), r = c(), i = Zn(), a = Vu(), o = _f();
	t.exports = new r({
		Extends: a,
		Mixins: [
			i.Alpha,
			i.BlendMode,
			i.Depth,
			i.Flip,
			i.GetBounds,
			i.Mask,
			i.Origin,
			i.Pipeline,
			i.PostPipeline,
			i.ScrollFactor,
			i.Size,
			i.TextureCrop,
			i.Tint,
			i.Transform,
			i.Visible,
			o
		],
		initialize: function(e, t, r, i, o) {
			a.call(this, e, "Sprite"), this._crop = this.resetCropObject(), this.anims = new n(this), this.setTexture(i, o), this.setPosition(t, r), this.setSizeToFrame(), this.setOriginFromFrame(), this.initPipeline(), this.initPostPipeline(!0);
		},
		addedToScene: function() {
			this.scene.sys.updateList.add(this);
		},
		removedFromScene: function() {
			this.scene.sys.updateList.remove(this);
		},
		preUpdate: function(e, t) {
			this.anims.update(e, t);
		},
		play: function(e, t) {
			return this.anims.play(e, t);
		},
		playReverse: function(e, t) {
			return this.anims.playReverse(e, t);
		},
		playAfterDelay: function(e, t) {
			return this.anims.playAfterDelay(e, t);
		},
		playAfterRepeat: function(e, t) {
			return this.anims.playAfterRepeat(e, t);
		},
		chain: function(e) {
			return this.anims.chain(e);
		},
		stop: function() {
			return this.anims.stop();
		},
		stopAfterDelay: function(e) {
			return this.anims.stopAfterDelay(e);
		},
		stopAfterRepeat: function(e) {
			return this.anims.stopAfterRepeat(e);
		},
		stopOnFrame: function(e) {
			return this.anims.stopOnFrame(e);
		},
		toJSON: function() {
			return i.ToJSON(this);
		},
		preDestroy: function() {
			this.anims.destroy(), this.anims = void 0;
		}
	});
})), yf = /* @__PURE__ */ e(((e, t) => {
	t.exports = function(e, t, n) {
		var r = e.canvas, i = e.context, a = e.style, o = [], s = 0, c = n.length;
		a.maxLines > 0 && a.maxLines < n.length && (c = a.maxLines), a.syncFont(r, i);
		for (var l = e.letterSpacing, u = 0; u < c; u++) {
			var d = a.strokeThickness;
			if (l === 0) d += i.measureText(n[u]).width;
			else {
				for (var f = n[u], p = 0; p < f.length; p++) d += i.measureText(f[p]).width;
				f.length > 1 && (d += l * (f.length - 1));
			}
			a.wordWrap && (d -= i.measureText(" ").width), o[u] = Math.ceil(d), s = Math.max(s, o[u]);
		}
		var m = t.fontSize + a.strokeThickness, h = m * c, g = e.lineSpacing;
		return c > 1 && (h += g * (c - 1)), {
			width: s,
			height: h,
			lines: c,
			lineWidths: o,
			lineSpacing: g,
			lineHeight: m
		};
	};
})), bf = /* @__PURE__ */ e(((e, t) => {
	var n = Z();
	t.exports = function(e, t, r, i) {
		if (t.width !== 0 && t.height !== 0) {
			r.addToRenderList(t);
			var a = t.frame, o = a.width, s = a.height, c = n.getTintAppendFloatAlpha, l = e.pipelines.set(t.pipeline, t), u = l.setTexture2D(a.glTexture, t);
			l.batchTexture(t, a.glTexture, o, s, t.x, t.y, o / t.style.resolution, s / t.style.resolution, t.scaleX, t.scaleY, t.rotation, t.flipX, t.flipY, t.scrollFactorX, t.scrollFactorY, t.displayOriginX, t.displayOriginY, 0, 0, o, s, c(t.tintTopLeft, r.alpha * t._alphaTL), c(t.tintTopRight, r.alpha * t._alphaTR), c(t.tintBottomLeft, r.alpha * t._alphaBL), c(t.tintBottomRight, r.alpha * t._alphaBR), t.tintFill, 0, 0, r, i, !1, u);
		}
	};
})), xf = /* @__PURE__ */ e(((e, t) => {
	t.exports = function(e, t, n, r) {
		t.width !== 0 && t.height !== 0 && (n.addToRenderList(t), e.batchSprite(t, t.frame, n, r));
	};
})), Sf = /* @__PURE__ */ e(((e, t) => {
	var n = X(), r = n, i = n;
	r = bf(), i = xf(), t.exports = {
		renderWebGL: r,
		renderCanvas: i
	};
})), Cf = /* @__PURE__ */ e(((e, t) => {
	var n = ft();
	t.exports = function(e) {
		var t = n.create(this), r = t.getContext("2d", { willReadFrequently: !0 });
		e.syncFont(t, r);
		var i = r.measureText(e.testString);
		if ("actualBoundingBoxAscent" in i) {
			var a = i.actualBoundingBoxAscent, o = i.actualBoundingBoxDescent;
			return n.remove(t), {
				ascent: a,
				descent: o,
				fontSize: a + o
			};
		}
		var s = Math.ceil(i.width * e.baselineX), c = s, l = 2 * c;
		c = c * e.baselineY | 0, t.width = s, t.height = l, r.fillStyle = "#f00", r.fillRect(0, 0, s, l), r.font = e._font, r.textBaseline = "alphabetic", r.fillStyle = "#000", r.fillText(e.testString, 0, c);
		var u = {
			ascent: 0,
			descent: 0,
			fontSize: 0
		}, d = r.getImageData(0, 0, s, l);
		if (!d) return u.ascent = c, u.descent = c + 6, u.fontSize = u.ascent + u.descent, n.remove(t), u;
		var f = d.data, p = f.length, m = s * 4, h, g, _ = 0, v = !1;
		for (h = 0; h < c; h++) {
			for (g = 0; g < m; g += 4) if (f[_ + g] !== 255) {
				v = !0;
				break;
			}
			if (!v) _ += m;
			else break;
		}
		for (u.ascent = c - h, _ = p - m, v = !1, h = l; h > c; h--) {
			for (g = 0; g < m; g += 4) if (f[_ + g] !== 255) {
				v = !0;
				break;
			}
			if (!v) _ -= m;
			else break;
		}
		return u.descent = h - c, u.fontSize = u.ascent + u.descent, n.remove(t), u;
	};
})), wf = /* @__PURE__ */ e(((e, t) => {
	var n = c(), r = qd(), i = C(), a = Cf(), o = {
		fontFamily: ["fontFamily", "Courier"],
		fontSize: ["fontSize", "16px"],
		fontStyle: ["fontStyle", ""],
		backgroundColor: ["backgroundColor", null],
		color: ["color", "#fff"],
		stroke: ["stroke", "#fff"],
		strokeThickness: ["strokeThickness", 0],
		shadowOffsetX: ["shadow.offsetX", 0],
		shadowOffsetY: ["shadow.offsetY", 0],
		shadowColor: ["shadow.color", "#000"],
		shadowBlur: ["shadow.blur", 0],
		shadowStroke: ["shadow.stroke", !1],
		shadowFill: ["shadow.fill", !1],
		align: ["align", "left"],
		maxLines: ["maxLines", 0],
		fixedWidth: ["fixedWidth", 0],
		fixedHeight: ["fixedHeight", 0],
		resolution: ["resolution", 0],
		rtl: ["rtl", !1],
		testString: ["testString", "|MÃ‰qgy"],
		baselineX: ["baselineX", 1.2],
		baselineY: ["baselineY", 1.4],
		wordWrapWidth: ["wordWrap.width", null],
		wordWrapCallback: ["wordWrap.callback", null],
		wordWrapCallbackScope: ["wordWrap.callbackScope", null],
		wordWrapUseAdvanced: ["wordWrap.useAdvancedWrap", !1]
	};
	t.exports = new n({
		initialize: function(e, t) {
			this.parent = e, this.fontFamily, this.fontSize, this.fontStyle, this.backgroundColor, this.color, this.stroke, this.strokeThickness, this.shadowOffsetX, this.shadowOffsetY, this.shadowColor, this.shadowBlur, this.shadowStroke, this.shadowFill, this.align, this.maxLines, this.fixedWidth, this.fixedHeight, this.resolution, this.rtl, this.testString, this.baselineX, this.baselineY, this.wordWrapWidth, this.wordWrapCallback, this.wordWrapCallbackScope, this.wordWrapUseAdvanced, this._font, this.setStyle(t, !1, !0);
		},
		setStyle: function(e, t, n) {
			for (var s in t === void 0 && (t = !0), n === void 0 && (n = !1), o) {
				var c = n ? o[s][1] : this[s];
				this[s] = s === "wordWrapCallback" || s === "wordWrapCallbackScope" ? i(e, o[s][0], c) : e && s === "fontSize" && typeof e.fontSize == "number" ? e.fontSize.toString() + "px" : r(e, o[s][0], c);
			}
			var l = i(e, "font", null);
			l !== null && this.setFont(l, !1), this._font = [
				this.fontStyle,
				this.fontSize,
				this.fontFamily
			].join(" ").trim();
			var u = i(e, "fill", null);
			u !== null && (this.color = u);
			var d = i(e, "metrics", !1);
			return d ? this.metrics = {
				ascent: i(d, "ascent", 0),
				descent: i(d, "descent", 0),
				fontSize: i(d, "fontSize", 0)
			} : (t || !this.metrics) && (this.metrics = a(this)), t ? this.parent.updateText() : this.parent;
		},
		syncFont: function(e, t) {
			t.font = this._font;
		},
		syncStyle: function(e, t) {
			t.textBaseline = "alphabetic", t.fillStyle = this.color, t.strokeStyle = this.stroke, t.lineWidth = this.strokeThickness, t.lineCap = "round", t.lineJoin = "round";
		},
		syncShadow: function(e, t) {
			t ? (e.shadowOffsetX = this.shadowOffsetX, e.shadowOffsetY = this.shadowOffsetY, e.shadowColor = this.shadowColor, e.shadowBlur = this.shadowBlur) : (e.shadowOffsetX = 0, e.shadowOffsetY = 0, e.shadowColor = 0, e.shadowBlur = 0);
		},
		update: function(e) {
			return e && (this._font = [
				this.fontStyle,
				this.fontSize,
				this.fontFamily
			].join(" ").trim(), this.metrics = a(this)), this.parent.updateText();
		},
		setFont: function(e, t) {
			t === void 0 && (t = !0);
			var n = e, r = "", a = "";
			if (typeof e != "string") n = i(e, "fontFamily", "Courier"), r = i(e, "fontSize", "16px"), a = i(e, "fontStyle", "");
			else {
				var o = e.split(" "), s = 0;
				a = o.length > 2 ? o[s++] : "", r = o[s++] || "16px", n = o[s++] || "Courier";
			}
			return (n !== this.fontFamily || r !== this.fontSize || a !== this.fontStyle) && (this.fontFamily = n, this.fontSize = r, this.fontStyle = a, t && this.update(!0)), this.parent;
		},
		setFontFamily: function(e) {
			return this.fontFamily !== e && (this.fontFamily = e, this.update(!0)), this.parent;
		},
		setFontStyle: function(e) {
			return this.fontStyle !== e && (this.fontStyle = e, this.update(!0)), this.parent;
		},
		setFontSize: function(e) {
			return typeof e == "number" && (e = e.toString() + "px"), this.fontSize !== e && (this.fontSize = e, this.update(!0)), this.parent;
		},
		setTestString: function(e) {
			return this.testString = e, this.update(!0);
		},
		setFixedSize: function(e, t) {
			return this.fixedWidth = e, this.fixedHeight = t, e && (this.parent.width = e), t && (this.parent.height = t), this.update(!1);
		},
		setBackgroundColor: function(e) {
			return this.backgroundColor = e, this.update(!1);
		},
		setFill: function(e) {
			return this.color = e, this.update(!1);
		},
		setColor: function(e) {
			return this.color = e, this.update(!1);
		},
		setResolution: function(e) {
			return this.resolution = e, this.update(!1);
		},
		setStroke: function(e, t) {
			return t === void 0 && (t = this.strokeThickness), e === void 0 && this.strokeThickness !== 0 ? (this.strokeThickness = 0, this.update(!0)) : (this.stroke !== e || this.strokeThickness !== t) && (this.stroke = e, this.strokeThickness = t, this.update(!0)), this.parent;
		},
		setShadow: function(e, t, n, r, i, a) {
			return e === void 0 && (e = 0), t === void 0 && (t = 0), n === void 0 && (n = "#000"), r === void 0 && (r = 0), i === void 0 && (i = !1), a === void 0 && (a = !0), this.shadowOffsetX = e, this.shadowOffsetY = t, this.shadowColor = n, this.shadowBlur = r, this.shadowStroke = i, this.shadowFill = a, this.update(!1);
		},
		setShadowOffset: function(e, t) {
			return e === void 0 && (e = 0), t === void 0 && (t = e), this.shadowOffsetX = e, this.shadowOffsetY = t, this.update(!1);
		},
		setShadowColor: function(e) {
			return e === void 0 && (e = "#000"), this.shadowColor = e, this.update(!1);
		},
		setShadowBlur: function(e) {
			return e === void 0 && (e = 0), this.shadowBlur = e, this.update(!1);
		},
		setShadowStroke: function(e) {
			return this.shadowStroke = e, this.update(!1);
		},
		setShadowFill: function(e) {
			return this.shadowFill = e, this.update(!1);
		},
		setWordWrapWidth: function(e, t) {
			return t === void 0 && (t = !1), this.wordWrapWidth = e, this.wordWrapUseAdvanced = t, this.update(!1);
		},
		setWordWrapCallback: function(e, t) {
			return t === void 0 && (t = null), this.wordWrapCallback = e, this.wordWrapCallbackScope = t, this.update(!1);
		},
		setAlign: function(e) {
			return e === void 0 && (e = "left"), this.align = e, this.update(!1);
		},
		setMaxLines: function(e) {
			return e === void 0 && (e = 0), this.maxLines = e, this.update(!1);
		},
		getTextMetrics: function() {
			var e = this.metrics;
			return {
				ascent: e.ascent,
				descent: e.descent,
				fontSize: e.fontSize
			};
		},
		toJSON: function() {
			var e = {};
			for (var t in o) e[t] = this[t];
			return e.metrics = this.getTextMetrics(), e;
		},
		destroy: function() {
			this.parent = void 0;
		}
	});
})), Tf = /* @__PURE__ */ e(((e, t) => {
	t.exports = function() {
		return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, function(e) {
			var t = Math.random() * 16 | 0;
			return (e === "x" ? t : t & 3 | 8).toString(16);
		});
	};
})), Ef = /* @__PURE__ */ e(((e, t) => {
	var n = Oc(), r = ft(), i = c(), a = Zn(), o = Vu(), s = yf(), l = C(), u = zc(), d = Sf(), f = wf(), p = Tf();
	t.exports = new i({
		Extends: o,
		Mixins: [
			a.Alpha,
			a.BlendMode,
			a.ComputedSize,
			a.Crop,
			a.Depth,
			a.Flip,
			a.GetBounds,
			a.Mask,
			a.Origin,
			a.Pipeline,
			a.PostPipeline,
			a.ScrollFactor,
			a.Tint,
			a.Transform,
			a.Visible,
			d
		],
		initialize: function(e, t, n, i, a) {
			t === void 0 && (t = 0), n === void 0 && (n = 0), o.call(this, e, "Text"), this.renderer = e.sys.renderer, this.setPosition(t, n), this.setOrigin(0, 0), this.initPipeline(), this.initPostPipeline(!0), this.canvas = r.create(this), this.context, this.style = new f(this, a), this.autoRound = !0, this.splitRegExp = /(?:\r\n|\r|\n)/, this._text = void 0, this.padding = {
				left: 0,
				right: 0,
				top: 0,
				bottom: 0
			}, this.width = 1, this.height = 1, this.lineSpacing = 0, this.letterSpacing = 0, this.style.resolution === 0 && (this.style.resolution = 1), this._crop = this.resetCropObject(), this._textureKey = p(), this.texture = e.sys.textures.addCanvas(this._textureKey, this.canvas), this.context = this.texture.context, this.frame = this.texture.get(), this.frame.source.resolution = this.style.resolution, this.renderer && this.renderer.gl && (this.renderer.deleteTexture(this.frame.source.glTexture), this.frame.source.glTexture = null), this.initRTL(), this.setText(i), a && a.padding && this.setPadding(a.padding), a && a.lineSpacing && this.setLineSpacing(a.lineSpacing), a && a.letterSpacing && this.setLetterSpacing(a.letterSpacing);
		},
		initRTL: function() {
			this.style.rtl ? (this.canvas.dir = "rtl", this.context.direction = "rtl", this.canvas.style.display = "none", n(this.canvas, this.scene.sys.canvas), this.originX = 1) : (this.canvas.dir = "ltr", this.context.direction = "ltr");
		},
		runWordWrap: function(e) {
			var t = this.style;
			if (t.wordWrapCallback) {
				var n = t.wordWrapCallback.call(t.wordWrapCallbackScope, e, this);
				return Array.isArray(n) && (n = n.join("\n")), n;
			}
			return t.wordWrapWidth ? t.wordWrapUseAdvanced ? this.advancedWordWrap(e, this.context, this.style.wordWrapWidth) : this.basicWordWrap(e, this.context, this.style.wordWrapWidth) : e;
		},
		advancedWordWrap: function(e, t, n) {
			for (var r = "", i = e.replace(/ +/gi, " ").split(this.splitRegExp), a = i.length, o = 0; o < a; o++) {
				var s = i[o], c = "";
				s = s.replace(/^ *|\s*$/gi, "");
				var l = s.length * this.letterSpacing;
				if (t.measureText(s).width + l < n) r += s + "\n";
				else {
					for (var u = n, d = s.split(" "), f = 0; f < d.length; f++) {
						var p = d[f], m = p + " ", h = m.length * this.letterSpacing, g = t.measureText(m).width + h;
						if (g > u) {
							if (f === 0) {
								for (var _ = m; _.length;) {
									_ = _.slice(0, -1);
									var v = _.length * this.letterSpacing;
									if (g = t.measureText(_).width + v, g <= u) break;
								}
								if (!_.length) throw Error("wordWrapWidth < a single character");
								var y = p.substr(_.length);
								d[f] = y, c += _;
							}
							var b = d[f].length ? f : f + 1, x = d.slice(b).join(" ").replace(/[ \n]*$/gi, "");
							i.splice(o + 1, 0, x), a = i.length;
							break;
						}
						c += m, u -= g;
					}
					r += c.replace(/[ \n]*$/gi, "") + "\n";
				}
			}
			return r = r.replace(/[\s|\n]*$/gi, ""), r;
		},
		basicWordWrap: function(e, t, n) {
			for (var r = "", i = e.split(this.splitRegExp), a = i.length - 1, o = t.measureText(" ").width, s = 0; s <= a; s++) {
				for (var c = n, l = i[s].split(" "), u = l.length - 1, d = 0; d <= u; d++) {
					var f = l[d], p = f.length * this.letterSpacing, m = t.measureText(f).width + p, h = m;
					d < u && (h += o), h > c && d > 0 && (r += "\n", c = n), r += f, d < u ? (r += " ", c -= h) : c -= m;
				}
				s < a && (r += "\n");
			}
			return r;
		},
		getWrappedText: function(e) {
			return e === void 0 && (e = this._text), this.style.syncFont(this.canvas, this.context), this.runWordWrap(e).split(this.splitRegExp);
		},
		setText: function(e) {
			return !e && e !== 0 && (e = ""), Array.isArray(e) && (e = e.join("\n")), e !== this._text && (this._text = e.toString(), this.updateText()), this;
		},
		appendText: function(e, t) {
			t === void 0 && (t = !0), !e && e !== 0 && (e = ""), Array.isArray(e) && (e = e.join("\n")), e = e.toString();
			var n = this._text.concat(t ? "\n" + e : e);
			return n !== this._text && (this._text = n, this.updateText()), this;
		},
		setStyle: function(e) {
			return this.style.setStyle(e);
		},
		setFont: function(e) {
			return this.style.setFont(e);
		},
		setFontFamily: function(e) {
			return this.style.setFontFamily(e);
		},
		setFontSize: function(e) {
			return this.style.setFontSize(e);
		},
		setFontStyle: function(e) {
			return this.style.setFontStyle(e);
		},
		setFixedSize: function(e, t) {
			return this.style.setFixedSize(e, t);
		},
		setBackgroundColor: function(e) {
			return this.style.setBackgroundColor(e);
		},
		setFill: function(e) {
			return this.style.setFill(e);
		},
		setColor: function(e) {
			return this.style.setColor(e);
		},
		setStroke: function(e, t) {
			return this.style.setStroke(e, t);
		},
		setShadow: function(e, t, n, r, i, a) {
			return this.style.setShadow(e, t, n, r, i, a);
		},
		setShadowOffset: function(e, t) {
			return this.style.setShadowOffset(e, t);
		},
		setShadowColor: function(e) {
			return this.style.setShadowColor(e);
		},
		setShadowBlur: function(e) {
			return this.style.setShadowBlur(e);
		},
		setShadowStroke: function(e) {
			return this.style.setShadowStroke(e);
		},
		setShadowFill: function(e) {
			return this.style.setShadowFill(e);
		},
		setWordWrapWidth: function(e, t) {
			return this.style.setWordWrapWidth(e, t);
		},
		setWordWrapCallback: function(e, t) {
			return this.style.setWordWrapCallback(e, t);
		},
		setAlign: function(e) {
			return this.style.setAlign(e);
		},
		setResolution: function(e) {
			return this.style.setResolution(e);
		},
		setLineSpacing: function(e) {
			return this.lineSpacing = e, this.updateText();
		},
		setLetterSpacing: function(e) {
			return this.letterSpacing = e, this.updateText();
		},
		setPadding: function(e, t, n, r) {
			if (typeof e == "object") {
				var i = e, a = l(i, "x", null);
				a === null ? (e = l(i, "left", 0), n = l(i, "right", e)) : (e = a, n = a);
				var o = l(i, "y", null);
				o === null ? (t = l(i, "top", 0), r = l(i, "bottom", t)) : (t = o, r = o);
			} else e === void 0 && (e = 0), t === void 0 && (t = e), n === void 0 && (n = e), r === void 0 && (r = t);
			return this.padding.left = e, this.padding.top = t, this.padding.right = n, this.padding.bottom = r, this.updateText();
		},
		setMaxLines: function(e) {
			return this.style.setMaxLines(e);
		},
		setRTL: function(e) {
			e === void 0 && (e = !0);
			var t = this.style;
			return t.rtl === e || (t.rtl = e, e ? (this.canvas.dir = "rtl", this.context.direction = "rtl", this.canvas.style.display = "none", n(this.canvas, this.scene.sys.canvas)) : (this.canvas.dir = "ltr", this.context.direction = "ltr"), t.align === "left" ? t.align = "right" : t.align === "right" && (t.align = "left")), this;
		},
		updateText: function() {
			var e = this.canvas, t = this.context, n = this.style, r = n.resolution, i = n.metrics;
			n.syncFont(e, t);
			var a = this._text;
			(n.wordWrapWidth || n.wordWrapCallback) && (a = this.runWordWrap(this._text));
			var o = a.split(this.splitRegExp), c = s(this, i, o), l = this.padding, u;
			n.fixedWidth === 0 ? (this.width = c.width + l.left + l.right, u = c.width) : (this.width = n.fixedWidth, u = this.width - l.left - l.right, u < c.width && (u = c.width)), this.height = n.fixedHeight === 0 ? c.height + l.top + l.bottom : n.fixedHeight;
			var d = this.width, f = this.height;
			this.updateDisplayOrigin(), d *= r, f *= r, d = Math.max(d, 1), f = Math.max(f, 1), e.width !== d || e.height !== f ? (e.width = d, e.height = f, this.frame.setSize(d, f), n.syncFont(e, t), n.rtl && (t.direction = "rtl")) : t.clearRect(0, 0, d, f), t.save(), t.scale(r, r), n.backgroundColor && (t.fillStyle = n.backgroundColor, t.fillRect(0, 0, d, f)), n.syncStyle(e, t), t.translate(l.left, l.top);
			for (var p, m, h = 0; h < c.lines; h++) {
				if (p = n.strokeThickness / 2, m = n.strokeThickness / 2 + h * c.lineHeight + i.ascent, h > 0 && (m += c.lineSpacing * h), n.rtl) p = d - p - l.left - l.right;
				else if (n.align === "right") p += u - c.lineWidths[h];
				else if (n.align === "center") p += (u - c.lineWidths[h]) / 2;
				else if (n.align === "justify" && c.lineWidths[h] / c.width >= .85) {
					var g = c.width - c.lineWidths[h], _ = t.measureText(" ").width, v = o[h].trim(), y = v.split(" ");
					g += (o[h].length - v.length) * _;
					for (var b = Math.floor(g / _), x = 0; b > 0;) y[x] += " ", x = (x + 1) % (y.length - 1 || 1), --b;
					o[h] = y.join(" ");
				}
				this.autoRound && (p = Math.round(p), m = Math.round(m));
				var S = this.letterSpacing;
				if (n.strokeThickness && S === 0 && (n.syncShadow(t, n.shadowStroke), t.strokeText(o[h], p, m)), n.color) {
					if (n.syncShadow(t, n.shadowFill), S !== 0) for (var C = 0, w = o[h].split(""), T = 0; T < w.length; T++) n.strokeThickness && (n.syncShadow(t, n.shadowStroke), t.strokeText(w[T], p + C, m), n.syncShadow(t, n.shadowFill)), t.fillText(w[T], p + C, m), C += t.measureText(w[T]).width + S;
					else t.fillText(o[h], p, m);
				}
			}
			t.restore(), this.renderer && this.renderer.gl && (this.frame.source.glTexture = this.renderer.canvasToTexture(e, this.frame.source.glTexture, !0));
			var E = this.input;
			return E && !E.customHitArea && (E.hitArea.width = this.width, E.hitArea.height = this.height), this;
		},
		getTextMetrics: function() {
			return this.style.getTextMetrics();
		},
		text: {
			get: function() {
				return this._text;
			},
			set: function(e) {
				this.setText(e);
			}
		},
		toJSON: function() {
			var e = a.ToJSON(this);
			return e.data = {
				autoRound: this.autoRound,
				text: this._text,
				style: this.style.toJSON(),
				padding: {
					left: this.padding.left,
					right: this.padding.right,
					top: this.padding.top,
					bottom: this.padding.bottom
				}
			}, e;
		},
		preDestroy: function() {
			u(this.canvas), r.remove(this.canvas);
			var e = this.texture;
			e && e.destroy();
		}
	});
})), Df = /* @__PURE__ */ e(((e, t) => {
	t.exports = function(e, t, n, r) {
		n.addToRenderList(t);
		var i = t.list, a = i.length;
		if (a !== 0) {
			var o = t.localTransform;
			r ? (o.loadIdentity(), o.multiply(r), o.translate(t.x, t.y), o.rotate(t.rotation), o.scale(t.scaleX, t.scaleY)) : o.applyITRS(t.x, t.y, t.rotation, t.scaleX, t.scaleY), e.pipelines.preBatch(t);
			var s = t.blendMode !== -1;
			s || e.setBlendMode(0);
			for (var c = t.alpha, l = t.scrollFactorX, u = t.scrollFactorY, d = 0; d < a; d++) {
				var f = i[d];
				if (f.willRender(n)) {
					var p, m, h, g;
					if (f.alphaTopLeft !== void 0) p = f.alphaTopLeft, m = f.alphaTopRight, h = f.alphaBottomLeft, g = f.alphaBottomRight;
					else {
						var _ = f.alpha;
						p = _, m = _, h = _, g = _;
					}
					var v = f.scrollFactorX, y = f.scrollFactorY;
					!s && f.blendMode !== e.currentBlendMode && e.setBlendMode(f.blendMode);
					var b = f.mask;
					b && b.preRenderWebGL(e, f, n);
					var x = f.type;
					x !== e.currentType && (e.newType = !0, e.currentType = x), e.nextTypeMatch = d < a - 1 && i[d + 1].type === e.currentType, f.setScrollFactor(v * l, y * u), f.setAlpha(p * c, m * c, h * c, g * c), f.renderWebGL(e, f, n, o, t), f.setAlpha(p, m, h, g), f.setScrollFactor(v, y), b && b.postRenderWebGL(e, n), e.newType = !1;
				}
			}
			e.pipelines.postBatch(t);
		}
	};
})), Of = /* @__PURE__ */ e(((e, t) => {
	t.exports = function(e, t, n, r) {
		n.addToRenderList(t);
		var i = t.list;
		if (i.length !== 0) {
			var a = t.localTransform;
			r ? (a.loadIdentity(), a.multiply(r), a.translate(t.x, t.y), a.rotate(t.rotation), a.scale(t.scaleX, t.scaleY)) : a.applyITRS(t.x, t.y, t.rotation, t.scaleX, t.scaleY);
			var o = t.blendMode !== -1;
			o || e.setBlendMode(0);
			var s = t._alpha, c = t.scrollFactorX, l = t.scrollFactorY;
			t.mask && t.mask.preRenderCanvas(e, null, n);
			for (var u = 0; u < i.length; u++) {
				var d = i[u];
				if (d.willRender(n)) {
					var f = d.alpha, p = d.scrollFactorX, m = d.scrollFactorY;
					!o && d.blendMode !== e.currentBlendMode && e.setBlendMode(d.blendMode), d.setScrollFactor(p * c, m * l), d.setAlpha(f * s), d.renderCanvas(e, d, n, a), d.setAlpha(f), d.setScrollFactor(p, m);
				}
			}
			t.mask && t.mask.postRenderCanvas(e);
		}
	};
})), kf = /* @__PURE__ */ e(((e, t) => {
	var n = X(), r = n, i = n;
	r = Df(), i = Of(), t.exports = {
		renderWebGL: r,
		renderCanvas: i
	};
})), Af = /* @__PURE__ */ e(((e, t) => {
	var n = en();
	t.exports = function(e, t, r) {
		r === void 0 && (r = new n());
		var i = Math.min(e.x, t.x), a = Math.min(e.y, t.y), o = Math.max(e.right, t.right) - i, s = Math.max(e.bottom, t.bottom) - a;
		return r.setTo(i, a, o, s);
	};
})), jf = /* @__PURE__ */ e(((e, t) => {
	var r = St(), i = n(), a = c(), o = Zn(), s = Bu(), l = Vu(), u = en(), d = kf(), f = Af(), p = K(), m = new o.TransformMatrix();
	t.exports = new a({
		Extends: l,
		Mixins: [
			o.AlphaSingle,
			o.BlendMode,
			o.ComputedSize,
			o.Depth,
			o.Mask,
			o.PostPipeline,
			o.Transform,
			o.Visible,
			d
		],
		initialize: function(e, t, n, r) {
			l.call(this, e, "Container"), this.list = [], this.exclusive = !0, this.maxSize = -1, this.position = 0, this.localTransform = new o.TransformMatrix(), this._sortKey = "", this._sysEvents = e.sys.events, this.scrollFactorX = 1, this.scrollFactorY = 1, this.initPostPipeline(), this.setPosition(t, n), this.setBlendMode(i.SKIP_CHECK), r && this.add(r);
		},
		originX: { get: function() {
			return .5;
		} },
		originY: { get: function() {
			return .5;
		} },
		displayOriginX: { get: function() {
			return this.width * .5;
		} },
		displayOriginY: { get: function() {
			return this.height * .5;
		} },
		setExclusive: function(e) {
			return e === void 0 && (e = !0), this.exclusive = e, this;
		},
		getBounds: function(e) {
			if (e === void 0 && (e = new u()), e.setTo(this.x, this.y, 0, 0), this.parentContainer) {
				var t = this.parentContainer.getBoundsTransformMatrix().transformPoint(this.x, this.y);
				e.setTo(t.x, t.y, 0, 0);
			}
			if (this.list.length > 0) {
				var n = this.list, r = new u(), i = !1;
				e.setEmpty();
				for (var a = 0; a < n.length; a++) {
					var o = n[a];
					o.getBounds && (o.getBounds(r), i ? f(r, e, e) : (e.setTo(r.x, r.y, r.width, r.height), i = !0));
				}
			}
			return e;
		},
		addHandler: function(e) {
			e.once(s.DESTROY, this.onChildDestroyed, this), this.exclusive && (e.parentContainer && e.parentContainer.remove(e), e.parentContainer = this, e.removeFromDisplayList(), e.addedToScene());
		},
		removeHandler: function(e) {
			e.off(s.DESTROY, this.remove, this), this.exclusive && (e.parentContainer = null, e.removedFromScene(), e.addToDisplayList());
		},
		pointToContainer: function(e, t) {
			t === void 0 && (t = new p()), this.parentContainer ? this.parentContainer.pointToContainer(e, t) : (t.x = e.x, t.y = e.y);
			var n = m;
			return n.applyITRS(this.x, this.y, this.rotation, this.scaleX, this.scaleY), n.invert(), n.transformPoint(e.x, e.y, t), t;
		},
		getBoundsTransformMatrix: function() {
			return this.getWorldTransformMatrix(m, this.localTransform);
		},
		add: function(e) {
			return r.Add(this.list, e, this.maxSize, this.addHandler, this), this;
		},
		addAt: function(e, t) {
			return r.AddAt(this.list, e, t, this.maxSize, this.addHandler, this), this;
		},
		getAt: function(e) {
			return this.list[e];
		},
		getIndex: function(e) {
			return this.list.indexOf(e);
		},
		sort: function(e, t) {
			return e && (t === void 0 && (t = function(t, n) {
				return t[e] - n[e];
			}), r.StableSort(this.list, t)), this;
		},
		getByName: function(e) {
			return r.GetFirst(this.list, "name", e);
		},
		getRandom: function(e, t) {
			return r.GetRandom(this.list, e, t);
		},
		getFirst: function(e, t, n, i) {
			return r.GetFirst(this.list, e, t, n, i);
		},
		getAll: function(e, t, n, i) {
			return r.GetAll(this.list, e, t, n, i);
		},
		count: function(e, t, n, i) {
			return r.CountAllMatching(this.list, e, t, n, i);
		},
		swap: function(e, t) {
			return r.Swap(this.list, e, t), this;
		},
		moveTo: function(e, t) {
			return r.MoveTo(this.list, e, t), this;
		},
		moveAbove: function(e, t) {
			return r.MoveAbove(this.list, e, t), this;
		},
		moveBelow: function(e, t) {
			return r.MoveBelow(this.list, e, t), this;
		},
		remove: function(e, t) {
			var n = r.Remove(this.list, e, this.removeHandler, this);
			if (t && n) {
				Array.isArray(n) || (n = [n]);
				for (var i = 0; i < n.length; i++) n[i].destroy();
			}
			return this;
		},
		removeAt: function(e, t) {
			var n = r.RemoveAt(this.list, e, this.removeHandler, this);
			return t && n && n.destroy(), this;
		},
		removeBetween: function(e, t, n) {
			var i = r.RemoveBetween(this.list, e, t, this.removeHandler, this);
			if (n) for (var a = 0; a < i.length; a++) i[a].destroy();
			return this;
		},
		removeAll: function(e) {
			var t = this.list;
			if (e) {
				for (var n = 0; n < t.length; n++) t[n] && t[n].scene && (t[n].off(s.DESTROY, this.onChildDestroyed, this), t[n].destroy());
				this.list = [];
			} else r.RemoveBetween(t, 0, t.length, this.removeHandler, this);
			return this;
		},
		bringToTop: function(e) {
			return r.BringToTop(this.list, e), this;
		},
		sendToBack: function(e) {
			return r.SendToBack(this.list, e), this;
		},
		moveUp: function(e) {
			return r.MoveUp(this.list, e), this;
		},
		moveDown: function(e) {
			return r.MoveDown(this.list, e), this;
		},
		reverse: function() {
			return this.list.reverse(), this;
		},
		shuffle: function() {
			return r.Shuffle(this.list), this;
		},
		replace: function(e, t, n) {
			return r.Replace(this.list, e, t) && (this.addHandler(t), this.removeHandler(e), n && e.destroy()), this;
		},
		exists: function(e) {
			return this.list.indexOf(e) > -1;
		},
		setAll: function(e, t, n, i) {
			return r.SetAll(this.list, e, t, n, i), this;
		},
		each: function(e, t) {
			var n = [null], r, i = this.list.slice(), a = i.length;
			for (r = 2; r < arguments.length; r++) n.push(arguments[r]);
			for (r = 0; r < a; r++) n[0] = i[r], e.apply(t, n);
			return this;
		},
		iterate: function(e, t) {
			for (var n = [null], r = 2; r < arguments.length; r++) n.push(arguments[r]);
			for (r = 0; r < this.list.length; r++) n[0] = this.list[r], e.apply(t, n);
			return this;
		},
		setScrollFactor: function(e, t, n) {
			return t === void 0 && (t = e), n === void 0 && (n = !1), this.scrollFactorX = e, this.scrollFactorY = t, n && (r.SetAll(this.list, "scrollFactorX", e), r.SetAll(this.list, "scrollFactorY", t)), this;
		},
		length: { get: function() {
			return this.list.length;
		} },
		first: { get: function() {
			return this.position = 0, this.list.length > 0 ? this.list[0] : null;
		} },
		last: { get: function() {
			return this.list.length > 0 ? (this.position = this.list.length - 1, this.list[this.position]) : null;
		} },
		next: { get: function() {
			return this.position < this.list.length ? (this.position++, this.list[this.position]) : null;
		} },
		previous: { get: function() {
			return this.position > 0 ? (this.position--, this.list[this.position]) : null;
		} },
		preDestroy: function() {
			this.removeAll(!!this.exclusive), this.localTransform.destroy(), this.list = [];
		},
		onChildDestroyed: function(e) {
			r.Remove(this.list, e), this.exclusive && (e.parentContainer = null, e.removedFromScene());
		}
	});
})), Mf = /* @__PURE__ */ e(((e, t) => {
	var n = Z();
	t.exports = function(e, t, r, i) {
		t.updateCanvas();
		var a = t.width, o = t.height;
		if (a !== 0 && o !== 0) {
			r.addToRenderList(t);
			var s = n.getTintAppendFloatAlpha, c = e.pipelines.set(t.pipeline, t), l = c.setTexture2D(t.fillPattern, t);
			c.batchTexture(t, t.fillPattern, t.displayFrame.width * t.tileScaleX, t.displayFrame.height * t.tileScaleY, t.x, t.y, a, o, t.scaleX, t.scaleY, t.rotation, t.flipX, t.flipY, t.scrollFactorX, t.scrollFactorY, t.originX * a, t.originY * o, 0, 0, a, o, s(t.tintTopLeft, r.alpha * t._alphaTL), s(t.tintTopRight, r.alpha * t._alphaTR), s(t.tintBottomLeft, r.alpha * t._alphaBL), s(t.tintBottomRight, r.alpha * t._alphaBR), t.tintFill, t.tilePositionX % t.displayFrame.width / t.displayFrame.width, t.tilePositionY % t.displayFrame.height / t.displayFrame.height, r, i, !1, l);
		}
	};
})), Nf = /* @__PURE__ */ e(((e, t) => {
	t.exports = function(e, t, n, r) {
		t.updateCanvas(), n.addToRenderList(t), e.batchSprite(t, t.frame, n, r);
	};
})), Pf = /* @__PURE__ */ e(((e, t) => {
	var n = X(), r = n, i = n;
	r = Mf(), i = Nf(), t.exports = {
		renderWebGL: r,
		renderCanvas: i
	};
})), Ff = /* @__PURE__ */ e(((e, t) => {
	var n = ft(), r = c(), i = Zn(), a = Vu(), o = ka(), s = dt(), l = Pf(), u = Tf(), d = K(), f = 8;
	t.exports = new r({
		Extends: a,
		Mixins: [
			i.Alpha,
			i.BlendMode,
			i.ComputedSize,
			i.Crop,
			i.Depth,
			i.Flip,
			i.GetBounds,
			i.Mask,
			i.Origin,
			i.Pipeline,
			i.PostPipeline,
			i.ScrollFactor,
			i.Tint,
			i.Transform,
			i.Visible,
			l
		],
		initialize: function(e, t, r, i, s, c, l) {
			var f = e.sys.renderer;
			a.call(this, e, "TileSprite");
			var p = e.sys.textures.get(c), m = p.get(l);
			m.source.compressionAlgorithm && (console.warn("TileSprite cannot use compressed texture"), p = e.sys.textures.get("__MISSING"), m = p.get()), p.type === "DynamicTexture" && (console.warn("TileSprite cannot use Dynamic Texture"), p = e.sys.textures.get("__MISSING"), m = p.get()), !i || !s ? (i ||= m.width, s ||= m.height) : (i = Math.floor(i), s = Math.floor(s)), this._tilePosition = new d(), this._tileScale = new d(1, 1), this.dirty = !1, this.renderer = f, this.canvas = n.create(this, i, s), this.context = this.canvas.getContext("2d", { willReadFrequently: !1 }), this.displayTexture = p, this.displayFrame = m, this._crop = this.resetCropObject(), this._textureKey = u(), this.texture = e.sys.textures.addCanvas(this._textureKey, this.canvas), this.frame = this.texture.get(), this.potWidth = o(m.width), this.potHeight = o(m.height), this.fillCanvas = n.create2D(this, this.potWidth, this.potHeight), this.fillContext = this.fillCanvas.getContext("2d", { willReadFrequently: !1 }), this.fillPattern = null, this.setPosition(t, r), this.setSize(i, s), this.setFrame(l), this.setOriginFromFrame(), this.initPipeline(), this.initPostPipeline(!0);
		},
		setTexture: function(e, t) {
			return this.displayTexture = this.scene.sys.textures.get(e), this.setFrame(t);
		},
		setFrame: function(e) {
			var t = this.displayTexture.get(e);
			return this.potWidth = o(t.width), this.potHeight = o(t.height), this.canvas.width = 0, !t.cutWidth || !t.cutHeight ? this.renderFlags &= ~f : this.renderFlags |= f, this.displayFrame = t, this.dirty = !0, this.updateTileTexture(), this;
		},
		setTilePosition: function(e, t) {
			return e !== void 0 && (this.tilePositionX = e), t !== void 0 && (this.tilePositionY = t), this;
		},
		setTileScale: function(e, t) {
			return e === void 0 && (e = this.tileScaleX), t === void 0 && (t = e), this.tileScaleX = e, this.tileScaleY = t, this;
		},
		updateTileTexture: function() {
			if (this.dirty && this.renderer) {
				var e = this.displayFrame;
				if (e.source.isRenderTexture || e.source.isGLTexture) console.warn("TileSprites can only use Image or Canvas based textures"), this.dirty = !1;
				else {
					var t = this.fillContext, n = this.fillCanvas, r = this.potWidth, i = this.potHeight;
					this.renderer && this.renderer.gl || (r = e.cutWidth, i = e.cutHeight), t.clearRect(0, 0, r, i), n.width = r, n.height = i, t.drawImage(e.source.image, e.cutX, e.cutY, e.cutWidth, e.cutHeight, 0, 0, r, i), this.fillPattern = this.renderer && this.renderer.gl ? this.renderer.canvasToTexture(n, this.fillPattern) : t.createPattern(n, "repeat"), this.updateCanvas(), this.dirty = !1;
				}
			}
		},
		updateCanvas: function() {
			var e = this.canvas;
			if ((e.width !== this.width || e.height !== this.height) && (e.width = this.width, e.height = this.height, this.frame.setSize(this.width, this.height), this.updateDisplayOrigin(), this.dirty = !0), !this.dirty || this.renderer && this.renderer.gl) this.dirty = !1;
			else {
				var t = this.context;
				this.scene.sys.game.config.antialias || s.disable(t);
				var n = this._tileScale.x, r = this._tileScale.y, i = this._tilePosition.x, a = this._tilePosition.y;
				t.clearRect(0, 0, this.width, this.height), t.save(), t.scale(n, r), t.translate(-i, -a), t.fillStyle = this.fillPattern, t.fillRect(i, a, this.width / n, this.height / r), t.restore(), this.dirty = !1;
			}
		},
		preDestroy: function() {
			this.renderer && this.renderer.gl && this.renderer.deleteTexture(this.fillPattern), n.remove(this.canvas), n.remove(this.fillCanvas), this.fillPattern = null, this.fillContext = null, this.fillCanvas = null, this.displayTexture = null, this.displayFrame = null;
			var e = this.texture;
			e && e.destroy(), this.renderer = null;
		},
		tilePositionX: {
			get: function() {
				return this._tilePosition.x;
			},
			set: function(e) {
				this._tilePosition.x = e, this.dirty = !0;
			}
		},
		tilePositionY: {
			get: function() {
				return this._tilePosition.y;
			},
			set: function(e) {
				this._tilePosition.y = e, this.dirty = !0;
			}
		},
		tileScaleX: {
			get: function() {
				return this._tileScale.x;
			},
			set: function(e) {
				this._tileScale.x = e, this.dirty = !0;
			}
		},
		tileScaleY: {
			get: function() {
				return this._tileScale.y;
			},
			set: function(e) {
				this._tileScale.y = e, this.dirty = !0;
			}
		}
	});
})), If = /* @__PURE__ */ e(((e, t) => {
	var n = c(), r = Zn(), i = Vu(), a = Qt();
	t.exports = new n({
		Extends: i,
		Mixins: [
			r.AlphaSingle,
			r.BlendMode,
			r.Depth,
			r.GetBounds,
			r.Mask,
			r.Origin,
			r.Pipeline,
			r.PostPipeline,
			r.ScrollFactor,
			r.Transform,
			r.Visible
		],
		initialize: function(e, t, n) {
			t === void 0 && (t = "Shape"), i.call(this, e, t), this.geom = n, this.pathData = [], this.pathIndexes = [], this.fillColor = 16777215, this.fillAlpha = 1, this.strokeColor = 16777215, this.strokeAlpha = 1, this.lineWidth = 1, this.isFilled = !1, this.isStroked = !1, this.closePath = !0, this._tempLine = new a(), this.width = 0, this.height = 0, this.initPipeline(), this.initPostPipeline();
		},
		setFillStyle: function(e, t) {
			return t === void 0 && (t = 1), e === void 0 ? this.isFilled = !1 : (this.fillColor = e, this.fillAlpha = t, this.isFilled = !0), this;
		},
		setStrokeStyle: function(e, t, n) {
			return n === void 0 && (n = 1), e === void 0 ? this.isStroked = !1 : (this.lineWidth = e, this.strokeColor = t, this.strokeAlpha = n, this.isStroked = !0), this;
		},
		setClosePath: function(e) {
			return this.closePath = e, this;
		},
		setSize: function(e, t) {
			return this.width = e, this.height = t, this;
		},
		setDisplaySize: function(e, t) {
			return this.displayWidth = e, this.displayHeight = t, this;
		},
		preDestroy: function() {
			this.geom = null, this._tempLine = null, this.pathData = [], this.pathIndexes = [];
		},
		displayWidth: {
			get: function() {
				return this.scaleX * this.width;
			},
			set: function(e) {
				this.scaleX = e / this.width;
			}
		},
		displayHeight: {
			get: function() {
				return this.scaleY * this.height;
			},
			set: function(e) {
				this.scaleY = e / this.height;
			}
		}
	});
})), Lf = /* @__PURE__ */ e(((e, t) => {
	var n = Z();
	t.exports = function(e, t, r, i, a, o) {
		for (var s = n.getTintAppendFloatAlpha(r.fillColor, r.fillAlpha * i), c = r.pathData, l = r.pathIndexes, u = 0; u < l.length; u += 3) {
			var d = l[u] * 2, f = l[u + 1] * 2, p = l[u + 2] * 2, m = c[d + 0] - a, h = c[d + 1] - o, g = c[f + 0] - a, _ = c[f + 1] - o, v = c[p + 0] - a, y = c[p + 1] - o, b = t.getX(m, h), x = t.getY(m, h), S = t.getX(g, _), C = t.getY(g, _), w = t.getX(v, y), T = t.getY(v, y);
			e.batchTri(r, b, x, S, C, w, T, 0, 0, 1, 1, s, s, s, 2);
		}
	};
})), Rf = /* @__PURE__ */ e(((e, t) => {
	var n = Z();
	t.exports = function(e, t, r, i, a) {
		var o = e.strokeTint, s = n.getTintAppendFloatAlpha(t.strokeColor, t.strokeAlpha * r);
		o.TL = s, o.TR = s, o.BL = s, o.BR = s;
		var c = t.pathData, l = c.length - 1, u = t.lineWidth, d = u / 2, f = c[0] - i, p = c[1] - a;
		t.closePath || (l -= 2);
		for (var m = 2; m < l; m += 2) {
			var h = c[m] - i, g = c[m + 1] - a;
			e.batchLine(f, p, h, g, d, d, u, m - 2, t.closePath ? m === l - 1 : !1), f = h, p = g;
		}
	};
})), zf = /* @__PURE__ */ e(((e, t) => {
	var n = Lf(), r = af(), i = Rf(), a = Z();
	t.exports = function(e, t, o, s) {
		o.addToRenderList(t);
		var c = e.pipelines.set(t.pipeline), l = r(t, o, s);
		c.calcMatrix.copyFrom(l.calc);
		var u = t._displayOriginX, d = t._displayOriginY, f = o.alpha * t.alpha;
		if (e.pipelines.preBatch(t), t.isRounded && t.isFilled) n(c, l.calc, t, f, u, d);
		else if (t.isFilled) {
			var p = c.fillTint, m = a.getTintAppendFloatAlpha(t.fillColor, t.fillAlpha * f);
			p.TL = m, p.TR = m, p.BL = m, p.BR = m, c.batchFillRect(-u, -d, t.width, t.height);
		}
		t.isStroked && i(c, t, f, u, d), e.pipelines.postBatch(t);
	};
})), Bf = /* @__PURE__ */ e(((e, t) => {
	t.exports = function(e, t, n, r) {
		var i = n || t.fillColor, a = r || t.fillAlpha, o = (i & 16711680) >>> 16, s = (i & 65280) >>> 8, c = i & 255;
		e.fillStyle = "rgba(" + o + "," + s + "," + c + "," + a + ")";
	};
})), Vf = /* @__PURE__ */ e(((e, t) => {
	t.exports = function(e, t, n, r) {
		var i = n || t.strokeColor, a = r || t.strokeAlpha, o = (i & 16711680) >>> 16, s = (i & 65280) >>> 8, c = i & 255;
		e.strokeStyle = "rgba(" + o + "," + s + "," + c + "," + a + ")", e.lineWidth = t.lineWidth;
	};
})), Hf = /* @__PURE__ */ e(((e, t) => {
	var n = Bf(), r = Vf(), i = sf(), a = function(e, t, n, r, i, a) {
		var o = Math.min(r / 2, i / 2), s = Math.min(a, o);
		s === 0 ? e.rect(t, n, r, i) : (e.moveTo(t + s, n), e.lineTo(t + r - s, n), e.arcTo(t + r, n, t + r, n + s, s), e.lineTo(t + r, n + i - s), e.arcTo(t + r, n + i, t + r - s, n + i, s), e.lineTo(t + s, n + i), e.arcTo(t, n + i, t, n + i - s, s), e.lineTo(t, n + s), e.arcTo(t, n, t + s, n, s), e.closePath());
	};
	t.exports = function(e, t, o, s) {
		o.addToRenderList(t);
		var c = e.currentContext;
		if (i(e, c, t, o, s)) {
			var l = t._displayOriginX, u = t._displayOriginY;
			t.isFilled && (n(c, t), t.isRounded ? (c.beginPath(), a(c, -l, -u, t.width, t.height, t.radius), c.fill()) : c.fillRect(-l, -u, t.width, t.height)), t.isStroked && (r(c, t), c.beginPath(), t.isRounded ? a(c, -l, -u, t.width, t.height, t.radius) : c.rect(-l, -u, t.width, t.height), c.stroke()), c.restore();
		}
	};
})), Uf = /* @__PURE__ */ e(((e, t) => {
	var n = X(), r = n, i = n;
	r = zf(), i = Hf(), t.exports = {
		renderWebGL: r,
		renderCanvas: i
	};
})), Wf = /* @__PURE__ */ e(((e, t) => {
	var n = c(), r = Ms(), i = en(), a = If();
	t.exports = new n({
		Extends: a,
		Mixins: [Uf()],
		initialize: function(e, t, n, r, o, s, c) {
			t === void 0 && (t = 0), n === void 0 && (n = 0), r === void 0 && (r = 128), o === void 0 && (o = 128), a.call(this, e, "Rectangle", new i(0, 0, r, o)), this.radius = 20, this.isRounded = !1, this.setPosition(t, n), this.setSize(r, o), s !== void 0 && this.setFillStyle(s, c), this.updateDisplayOrigin(), this.updateData();
		},
		setRounded: function(e) {
			return e === void 0 && (e = 16), this.radius = e, this.isRounded = e > 0, this.updateRoundedData();
		},
		setSize: function(e, t) {
			this.width = e, this.height = t, this.geom.setSize(e, t), this.updateData(), this.updateDisplayOrigin();
			var n = this.input;
			return n && !n.customHitArea && (n.hitArea.width = e, n.hitArea.height = t), this;
		},
		updateData: function() {
			if (this.isRounded) return this.updateRoundedData();
			var e = [], t = this.geom, n = this._tempLine;
			return t.getLineA(n), e.push(n.x1, n.y1, n.x2, n.y2), t.getLineB(n), e.push(n.x2, n.y2), t.getLineC(n), e.push(n.x2, n.y2), t.getLineD(n), e.push(n.x2, n.y2), this.pathData = e, this;
		},
		updateRoundedData: function() {
			var e = [], t = this.width / 2, n = this.height / 2, i = Math.min(t, n), a = Math.min(this.radius, i), o = t, s = n, c = Math.max(1, Math.floor(a / 5));
			return this.arcTo(e, o - t + a, s - n + a, a, Math.PI, Math.PI * 1.5, c), e.push(o + t - a, s - n), this.arcTo(e, o + t - a, s - n + a, a, Math.PI * 1.5, Math.PI * 2, c), e.push(o + t, s + n - a), this.arcTo(e, o + t - a, s + n - a, a, 0, Math.PI * .5, c), e.push(o - t + a, s + n), this.arcTo(e, o - t + a, s + n - a, a, Math.PI * .5, Math.PI, c), e.push(o - t, s - n + a), this.pathIndexes = r(e), this.pathData = e, this;
		},
		arcTo: function(e, t, n, r, i, a, o) {
			for (var s = (a - i) / o, c = 0; c <= o; c++) {
				var l = i + s * c;
				e.push(t + Math.cos(l) * r, n + Math.sin(l) * r);
			}
		}
	});
})), Gf = /* @__PURE__ */ e(((e, t) => {
	var n = af(), r = Lf(), i = Rf();
	t.exports = function(e, t, a, o) {
		a.addToRenderList(t);
		var s = e.pipelines.set(t.pipeline), c = n(t, a, o), l = s.calcMatrix.copyFrom(c.calc), u = t._displayOriginX, d = t._displayOriginY, f = a.alpha * t.alpha;
		e.pipelines.preBatch(t), t.isFilled && r(s, l, t, f, u, d), t.isStroked && i(s, t, f, u, d), e.pipelines.postBatch(t);
	};
})), Kf = /* @__PURE__ */ e(((e, t) => {
	var n = An(), r = Bf(), i = Vf(), a = sf();
	t.exports = function(e, t, o, s) {
		o.addToRenderList(t);
		var c = e.currentContext;
		if (a(e, c, t, o, s)) {
			var l = t.radius;
			c.beginPath(), c.arc(l - t.originX * (l * 2), l - t.originY * (l * 2), l, n(t._startAngle), n(t._endAngle), t.anticlockwise), t.closePath && c.closePath(), t.isFilled && (r(c, t), c.fill()), t.isStroked && (i(c, t), c.stroke()), c.restore();
		}
	};
})), qf = /* @__PURE__ */ e(((e, t) => {
	var n = X(), r = n, i = n;
	r = Gf(), i = Kf(), t.exports = {
		renderWebGL: r,
		renderCanvas: i
	};
})), Jf = /* @__PURE__ */ e(((e, t) => {
	t.exports = function(e, t, n) {
		return e.radius > 0 && t >= e.left && t <= e.right && n >= e.top && n <= e.bottom && (e.x - t) * (e.x - t) + (e.y - n) * (e.y - n) <= e.radius * e.radius;
	};
})), Yf = /* @__PURE__ */ e(((e, t) => {
	var n = G();
	t.exports = function(e, t, r) {
		return r === void 0 && (r = new n()), r.x = e.x + e.radius * Math.cos(t), r.y = e.y + e.radius * Math.sin(t), r;
	};
})), Xf = /* @__PURE__ */ e(((e, t) => {
	var n = Yf(), r = Ga(), i = H(), a = G();
	t.exports = function(e, t, o) {
		return o === void 0 && (o = new a()), n(e, r(t, 0, i.PI2), o);
	};
})), Zf = /* @__PURE__ */ e(((e, t) => {
	t.exports = function(e) {
		return 2 * (Math.PI * e.radius);
	};
})), Qf = /* @__PURE__ */ e(((e, t) => {
	var n = Zf(), r = Yf(), i = Ga(), a = H();
	t.exports = function(e, t, o, s) {
		s === void 0 && (s = []), !t && o > 0 && (t = n(e) / o);
		for (var c = 0; c < t; c++) {
			var l = i(c / t, 0, a.PI2);
			s.push(r(e, l));
		}
		return s;
	};
})), $f = /* @__PURE__ */ e(((e, t) => {
	var n = G();
	t.exports = function(e, t) {
		t === void 0 && (t = new n());
		var r = 2 * Math.PI * Math.random(), i = Math.random() + Math.random(), a = i > 1 ? 2 - i : i, o = a * Math.cos(r), s = a * Math.sin(r);
		return t.x = e.x + o * e.radius, t.y = e.y + s * e.radius, t;
	};
})), ep = /* @__PURE__ */ e(((e, t) => {
	var n = c(), r = Jf(), i = Xf(), a = Qf(), o = Wt(), s = $f();
	t.exports = new n({
		initialize: function(e, t, n) {
			e === void 0 && (e = 0), t === void 0 && (t = 0), n === void 0 && (n = 0), this.type = o.CIRCLE, this.x = e, this.y = t, this._radius = n, this._diameter = n * 2;
		},
		contains: function(e, t) {
			return r(this, e, t);
		},
		getPoint: function(e, t) {
			return i(this, e, t);
		},
		getPoints: function(e, t, n) {
			return a(this, e, t, n);
		},
		getRandomPoint: function(e) {
			return s(this, e);
		},
		setTo: function(e, t, n) {
			return this.x = e, this.y = t, this._radius = n, this._diameter = n * 2, this;
		},
		setEmpty: function() {
			return this._radius = 0, this._diameter = 0, this;
		},
		setPosition: function(e, t) {
			return t === void 0 && (t = e), this.x = e, this.y = t, this;
		},
		isEmpty: function() {
			return this._radius <= 0;
		},
		radius: {
			get: function() {
				return this._radius;
			},
			set: function(e) {
				this._radius = e, this._diameter = e * 2;
			}
		},
		diameter: {
			get: function() {
				return this._diameter;
			},
			set: function(e) {
				this._diameter = e, this._radius = e * .5;
			}
		},
		left: {
			get: function() {
				return this.x - this._radius;
			},
			set: function(e) {
				this.x = e + this._radius;
			}
		},
		right: {
			get: function() {
				return this.x + this._radius;
			},
			set: function(e) {
				this.x = e - this._radius;
			}
		},
		top: {
			get: function() {
				return this.y - this._radius;
			},
			set: function(e) {
				this.y = e + this._radius;
			}
		},
		bottom: {
			get: function() {
				return this.y + this._radius;
			},
			set: function(e) {
				this.y = e - this._radius;
			}
		}
	});
})), tp = /* @__PURE__ */ e(((e, t) => {
	var n = qf(), r = c(), i = An(), a = Ms(), o = ep(), s = H(), l = If();
	t.exports = new r({
		Extends: l,
		Mixins: [n],
		initialize: function(e, t, n, r, i, a, s, c, u) {
			t === void 0 && (t = 0), n === void 0 && (n = 0), r === void 0 && (r = 128), i === void 0 && (i = 0), a === void 0 && (a = 360), s === void 0 && (s = !1), l.call(this, e, "Arc", new o(0, 0, r)), this._startAngle = i, this._endAngle = a, this._anticlockwise = s, this._iterations = .01, this.setPosition(t, n);
			var d = this.geom.radius * 2;
			this.setSize(d, d), c !== void 0 && this.setFillStyle(c, u), this.updateDisplayOrigin(), this.updateData();
		},
		iterations: {
			get: function() {
				return this._iterations;
			},
			set: function(e) {
				this._iterations = e, this.updateData();
			}
		},
		radius: {
			get: function() {
				return this.geom.radius;
			},
			set: function(e) {
				this.geom.radius = e;
				var t = e * 2;
				this.setSize(t, t), this.updateDisplayOrigin(), this.updateData();
			}
		},
		startAngle: {
			get: function() {
				return this._startAngle;
			},
			set: function(e) {
				this._startAngle = e, this.updateData();
			}
		},
		endAngle: {
			get: function() {
				return this._endAngle;
			},
			set: function(e) {
				this._endAngle = e, this.updateData();
			}
		},
		anticlockwise: {
			get: function() {
				return this._anticlockwise;
			},
			set: function(e) {
				this._anticlockwise = e, this.updateData();
			}
		},
		setRadius: function(e) {
			return this.radius = e, this;
		},
		setIterations: function(e) {
			return e === void 0 && (e = .01), this.iterations = e, this;
		},
		setStartAngle: function(e, t) {
			return this._startAngle = e, t !== void 0 && (this._anticlockwise = t), this.updateData();
		},
		setEndAngle: function(e, t) {
			return this._endAngle = e, t !== void 0 && (this._anticlockwise = t), this.updateData();
		},
		updateData: function() {
			var e = this._iterations, t = e, n = this.geom.radius, r = i(this._startAngle), o = i(this._endAngle), c = this._anticlockwise, l = n, u = n;
			o -= r, c ? o < -s.PI2 ? o = -s.PI2 : o > 0 && (o = -s.PI2 + o % s.PI2) : o > s.PI2 ? o = s.PI2 : o < 0 && (o = s.PI2 + o % s.PI2);
			for (var d = [l + Math.cos(r) * n, u + Math.sin(r) * n], f; t < 1;) f = o * t + r, d.push(l + Math.cos(f) * n, u + Math.sin(f) * n), t += e;
			return f = o + r, d.push(l + Math.cos(f) * n, u + Math.sin(f) * n), d.push(l + Math.cos(r) * n, u + Math.sin(r) * n), this.pathIndexes = a(d), this.pathData = d, this;
		}
	});
})), np = /* @__PURE__ */ e(((e, t) => {
	var n = Si(), r = ou();
	t.exports = function(e, t) {
		var i = n.Power0;
		if (typeof e == "string") {
			if (n.hasOwnProperty(e)) i = n[e];
			else {
				var a = "";
				if (e.indexOf(".")) {
					a = e.substring(e.indexOf(".") + 1);
					var o = a.toLowerCase();
					o === "in" ? a = "easeIn" : o === "out" ? a = "easeOut" : o === "inout" && (a = "easeInOut");
				}
				e = r(e.substring(0, e.indexOf(".") + 1) + a), n.hasOwnProperty(e) && (i = n[e]);
			}
		} else typeof e == "function" && (i = e);
		if (!t) return i;
		var s = t.slice(0);
		return s.unshift(0), function(e) {
			return s[0] = e, i.apply(this, s);
		};
	};
})), rp = /* @__PURE__ */ e(((e, t) => {
	var n = va(), r = ba(), i = {
		bezier: n,
		catmull: r,
		catmullrom: r,
		linear: Sa()
	};
	t.exports = function(e) {
		if (e === null) return null;
		var t = i.linear;
		return typeof e == "string" ? i.hasOwnProperty(e) && (t = i[e]) : typeof e == "function" && (t = e), t;
	};
})), ip = /* @__PURE__ */ e(((e, t) => {
	var n = se(), r = s(), i = c(), a = Yi(), o = np(), l = V(), u = rp(), d = Fa(), f = Kn();
	t.exports = new i({
		initialize: function(e, t, n) {
			n === void 0 && (n = !1), this.propertyKey = e, this.propertyValue = t, this.defaultValue = t, this.steps = 0, this.counter = 0, this.yoyo = !1, this.direction = 0, this.start = 0, this.current = 0, this.end = 0, this.ease = null, this.interpolation = null, this.emitOnly = n, this.onEmit = this.defaultEmit, this.onUpdate = this.defaultUpdate, this.active = !0, this.method = 0, this._onEmit, this._onUpdate;
		},
		loadConfig: function(e, t) {
			e === void 0 && (e = {}), t && (this.propertyKey = t), this.propertyValue = l(e, this.propertyKey, this.defaultValue), this.method = this.getMethod(), this.setMethods(), this.emitOnly && (this.onUpdate = this.defaultUpdate);
		},
		toJSON: function() {
			return JSON.stringify(this.propertyValue);
		},
		onChange: function(e) {
			var t;
			switch (this.method) {
				case 1:
				case 3:
				case 8:
					t = e;
					break;
				case 2:
					this.propertyValue.indexOf(e) >= 0 && (t = e);
					break;
				case 4:
					t = d(e, (this.end - this.start) / this.steps), this.counter = t;
					break;
				case 5:
				case 6:
				case 7:
					t = r(e, this.start, this.end);
					break;
				case 9: t = this.start[0];
			}
			return this.current = t, this;
		},
		getMethod: function() {
			var e = this.propertyValue;
			if (e === null) return 0;
			var t = typeof e;
			if (t === "number") return 1;
			if (Array.isArray(e)) return 2;
			if (t === "function") return 3;
			if (t === "object") {
				if (this.hasBoth(e, "start", "end")) return this.has(e, "steps") ? 4 : 5;
				if (this.hasBoth(e, "min", "max")) return 6;
				if (this.has(e, "random")) return 7;
				if (this.hasEither(e, "onEmit", "onUpdate")) return 8;
				if (this.hasEither(e, "values", "interpolation")) return 9;
			}
			return 0;
		},
		setMethods: function() {
			var e = this.propertyValue, t = e, n = this.defaultEmit, r = this.defaultUpdate;
			switch (this.method) {
				case 1:
					n = this.staticValueEmit;
					break;
				case 2:
					n = this.randomStaticValueEmit, t = e[0];
					break;
				case 3:
					this._onEmit = e, n = this.proxyEmit, t = this.defaultValue;
					break;
				case 4:
					this.start = e.start, this.end = e.end, this.steps = e.steps, this.counter = this.start, this.yoyo = this.has(e, "yoyo") ? e.yoyo : !1, this.direction = 0, n = this.steppedEmit, t = this.start;
					break;
				case 5:
					this.start = e.start, this.end = e.end;
					var i = this.has(e, "ease") ? e.ease : "Linear";
					this.ease = o(i, e.easeParams), n = this.has(e, "random") && e.random ? this.randomRangedValueEmit : this.easedValueEmit, r = this.easeValueUpdate, t = this.start;
					break;
				case 6:
					this.start = e.min, this.end = e.max, n = this.has(e, "int") && e.int ? this.randomRangedIntEmit : this.randomRangedValueEmit, t = this.start;
					break;
				case 7:
					var a = e.random;
					Array.isArray(a) && (this.start = a[0], this.end = a[1]), n = this.randomRangedIntEmit, t = this.start;
					break;
				case 8:
					this._onEmit = this.has(e, "onEmit") ? e.onEmit : this.defaultEmit, this._onUpdate = this.has(e, "onUpdate") ? e.onUpdate : this.defaultUpdate, n = this.proxyEmit, r = this.proxyUpdate, t = this.defaultValue;
					break;
				case 9:
					this.start = e.values;
					var s = this.has(e, "ease") ? e.ease : "Linear";
					this.ease = o(s, e.easeParams), this.interpolation = u(e.interpolation), n = this.easedValueEmit, r = this.easeValueUpdate, t = this.start[0];
			}
			return this.onEmit = n, this.onUpdate = r, this.current = t, this;
		},
		has: function(e, t) {
			return e.hasOwnProperty(t);
		},
		hasBoth: function(e, t, n) {
			return e.hasOwnProperty(t) && e.hasOwnProperty(n);
		},
		hasEither: function(e, t, n) {
			return e.hasOwnProperty(t) || e.hasOwnProperty(n);
		},
		defaultEmit: function() {
			return this.defaultValue;
		},
		defaultUpdate: function(e, t, n, r) {
			return r;
		},
		proxyEmit: function(e, t, n) {
			var r = this._onEmit(e, t, n);
			return this.current = r, r;
		},
		proxyUpdate: function(e, t, n, r) {
			var i = this._onUpdate(e, t, n, r);
			return this.current = i, i;
		},
		staticValueEmit: function() {
			return this.current;
		},
		staticValueUpdate: function() {
			return this.current;
		},
		randomStaticValueEmit: function() {
			var e = Math.floor(Math.random() * this.propertyValue.length);
			return this.current = this.propertyValue[e], this.current;
		},
		randomRangedValueEmit: function(e, t) {
			var n = a(this.start, this.end);
			return e && e.data[t] && (e.data[t].min = n, e.data[t].max = this.end), this.current = n, n;
		},
		randomRangedIntEmit: function(e, t) {
			var r = n(this.start, this.end);
			return e && e.data[t] && (e.data[t].min = r, e.data[t].max = this.end), this.current = r, r;
		},
		steppedEmit: function() {
			var e = this.counter, t = e, n = (this.end - this.start) / this.steps;
			if (this.yoyo) {
				var r;
				this.direction === 0 ? (t += n, t >= this.end && (r = t - this.end, t = this.end - r, this.direction = 1)) : (t -= n, t <= this.start && (r = this.start - t, t = this.start + r, this.direction = 0)), this.counter = t;
			} else this.counter = f(t + n, this.start, this.end);
			return this.current = e, e;
		},
		easedValueEmit: function(e, t) {
			if (e && e.data[t]) {
				var n = e.data[t];
				n.min = this.start, n.max = this.end;
			}
			return this.current = this.start, this.start;
		},
		easeValueUpdate: function(e, t, n) {
			var r = e.data[t], i, a = this.ease(n);
			return i = this.interpolation ? this.interpolation(this.start, a) : (r.max - r.min) * a + r.min, this.current = i, i;
		},
		destroy: function() {
			this.propertyValue = null, this.defaultValue = null, this.ease = null, this.interpolation = null, this._onEmit = null, this._onUpdate = null;
		}
	});
})), ap = /* @__PURE__ */ e(((e, t) => {
	var n = c(), r = ip(), i = _r(), a = np(), o = rp(), s = Cr();
	t.exports = new n({
		Extends: r,
		initialize: function(e) {
			r.call(this, e, null, !1), this.active = !1, this.easeName = "Linear", this.r = [], this.g = [], this.b = [];
		},
		getMethod: function() {
			return this.propertyValue === null ? 0 : 9;
		},
		setMethods: function() {
			var e = this.propertyValue, t = e, n = this.defaultEmit, r = this.defaultUpdate;
			if (this.method === 9) {
				this.start = e[0], this.ease = a("Linear"), this.interpolation = o("linear"), n = this.easedValueEmit, r = this.easeValueUpdate, t = e[0], this.active = !0, this.r.length = 0, this.g.length = 0, this.b.length = 0;
				for (var i = 0; i < e.length; i++) {
					var c = s(e[i]);
					this.r.push(c.r), this.g.push(c.g), this.b.push(c.b);
				}
			}
			return this.onEmit = n, this.onUpdate = r, this.current = t, this;
		},
		setEase: function(e) {
			this.easeName = e, this.ease = a(e);
		},
		easedValueEmit: function() {
			return this.current = this.start, this.start;
		},
		easeValueUpdate: function(e, t, n) {
			var r = this.ease(n), a = i(this.interpolation(this.r, r), this.interpolation(this.g, r), this.interpolation(this.b, r));
			return this.current = a, a;
		}
	});
})), op = /* @__PURE__ */ e(((e, t) => {
	t.exports = "complete";
})), sp = /* @__PURE__ */ e(((e, t) => {
	t.exports = "deathzone";
})), cp = /* @__PURE__ */ e(((e, t) => {
	t.exports = "explode";
})), lp = /* @__PURE__ */ e(((e, t) => {
	t.exports = "start";
})), up = /* @__PURE__ */ e(((e, t) => {
	t.exports = "stop";
})), dp = /* @__PURE__ */ e(((e, t) => {
	t.exports = {
		COMPLETE: op(),
		DEATH_ZONE: sp(),
		EXPLODE: cp(),
		START: lp(),
		STOP: up()
	};
})), fp = /* @__PURE__ */ e(((e, t) => {
	t.exports = new (c())({
		initialize: function(e, t, n) {
			e === void 0 && (e = 0), t === void 0 && (t = 0), n === void 0 && (n = !0), this.emitter, this.x = e, this.y = t, this.active = n;
		},
		update: function() {},
		destroy: function() {
			this.emitter = null;
		}
	});
})), pp = /* @__PURE__ */ e(((e, t) => {
	var n = c(), r = V(), i = fp();
	t.exports = new n({
		Extends: i,
		initialize: function(e, t, n, a, o) {
			if (typeof e == "object") {
				var s = e;
				e = r(s, "x", 0), t = r(s, "y", 0), n = r(s, "power", 0), a = r(s, "epsilon", 100), o = r(s, "gravity", 50);
			} else e === void 0 && (e = 0), t === void 0 && (t = 0), n === void 0 && (n = 0), a === void 0 && (a = 100), o === void 0 && (o = 50);
			i.call(this, e, t, !0), this._gravity = o, this._power = n * o, this._epsilon = a * a;
		},
		update: function(e, t) {
			var n = this.x - e.x, r = this.y - e.y, i = n * n + r * r;
			if (i !== 0) {
				var a = Math.sqrt(i);
				i < this._epsilon && (i = this._epsilon);
				var o = this._power * t / (i * a) * 100;
				e.velocityX += n * o, e.velocityY += r * o;
			}
		},
		epsilon: {
			get: function() {
				return Math.sqrt(this._epsilon);
			},
			set: function(e) {
				this._epsilon = e * e;
			}
		},
		power: {
			get: function() {
				return this._power / this._gravity;
			},
			set: function(e) {
				this._power = e * this._gravity;
			}
		},
		gravity: {
			get: function() {
				return this._gravity;
			},
			set: function(e) {
				var t = this.power;
				this._gravity = e, this.power = t;
			}
		}
	});
})), mp = /* @__PURE__ */ e(((e, t) => {
	var n = ce(), r = s(), i = c(), a = An(), o = en(), l = tn(), u = K();
	t.exports = new i({
		initialize: function(e) {
			this.emitter = e, this.texture = null, this.frame = null, this.x = 0, this.y = 0, this.worldPosition = new u(), this.velocityX = 0, this.velocityY = 0, this.accelerationX = 0, this.accelerationY = 0, this.maxVelocityX = 1e4, this.maxVelocityY = 1e4, this.bounce = 0, this.scaleX = 1, this.scaleY = 1, this.alpha = 1, this.angle = 0, this.rotation = 0, this.tint = 16777215, this.life = 1e3, this.lifeCurrent = 1e3, this.delayCurrent = 0, this.holdCurrent = 0, this.lifeT = 0, this.data = {
				tint: {
					min: 16777215,
					max: 16777215
				},
				alpha: {
					min: 1,
					max: 1
				},
				rotate: {
					min: 0,
					max: 0
				},
				scaleX: {
					min: 1,
					max: 1
				},
				scaleY: {
					min: 1,
					max: 1
				},
				x: {
					min: 0,
					max: 0
				},
				y: {
					min: 0,
					max: 0
				},
				accelerationX: {
					min: 0,
					max: 0
				},
				accelerationY: {
					min: 0,
					max: 0
				},
				maxVelocityX: {
					min: 0,
					max: 0
				},
				maxVelocityY: {
					min: 0,
					max: 0
				},
				moveToX: {
					min: 0,
					max: 0
				},
				moveToY: {
					min: 0,
					max: 0
				},
				bounce: {
					min: 0,
					max: 0
				}
			}, this.isCropped = !1, this.scene = e.scene, this.anims = null, this.emitter.anims.length > 0 && (this.anims = new n(this)), this.bounds = new o();
		},
		emit: function(e, t, n, r, i, a) {
			return this.emitter.emit(e, t, n, r, i, a);
		},
		isAlive: function() {
			return this.lifeCurrent > 0;
		},
		kill: function() {
			this.lifeCurrent = 0;
		},
		setPosition: function(e, t) {
			e === void 0 && (e = 0), t === void 0 && (t = 0), this.x = e, this.y = t;
		},
		fire: function(e, t) {
			var n = this.emitter, r = n.ops, i = n.getAnim();
			if (i ? this.anims.play(i) : (this.frame = n.getFrame(), this.texture = this.frame.texture), !this.frame) throw Error("Particle has no texture frame");
			if (n.getEmitZone(this), e === void 0 ? this.x += r.x.onEmit(this, "x") : r.x.steps > 0 ? this.x += e + r.x.onEmit(this, "x") : this.x += e, t === void 0 ? this.y += r.y.onEmit(this, "y") : r.y.steps > 0 ? this.y += t + r.y.onEmit(this, "y") : this.y += t, this.life = r.lifespan.onEmit(this, "lifespan"), this.lifeCurrent = this.life, this.lifeT = 0, this.delayCurrent = r.delay.onEmit(this, "delay"), this.holdCurrent = r.hold.onEmit(this, "hold"), this.scaleX = r.scaleX.onEmit(this, "scaleX"), this.scaleY = r.scaleY.active ? r.scaleY.onEmit(this, "scaleY") : this.scaleX, this.angle = r.rotate.onEmit(this, "rotate"), this.rotation = a(this.angle), n.worldMatrix.transformPoint(this.x, this.y, this.worldPosition), this.delayCurrent === 0 && n.getDeathZone(this)) return this.lifeCurrent = 0, !1;
			var o = r.speedX.onEmit(this, "speedX"), s = r.speedY.active ? r.speedY.onEmit(this, "speedY") : o;
			if (n.radial) {
				var c = a(r.angle.onEmit(this, "angle"));
				this.velocityX = Math.cos(c) * Math.abs(o), this.velocityY = Math.sin(c) * Math.abs(s);
			} else if (n.moveTo) {
				var l = r.moveToX.onEmit(this, "moveToX"), u = r.moveToY.onEmit(this, "moveToY"), d = this.life / 1e3;
				this.velocityX = (l - this.x) / d, this.velocityY = (u - this.y) / d;
			} else this.velocityX = o, this.velocityY = s;
			return n.acceleration && (this.accelerationX = r.accelerationX.onEmit(this, "accelerationX"), this.accelerationY = r.accelerationY.onEmit(this, "accelerationY")), this.maxVelocityX = r.maxVelocityX.onEmit(this, "maxVelocityX"), this.maxVelocityY = r.maxVelocityY.onEmit(this, "maxVelocityY"), this.bounce = r.bounce.onEmit(this, "bounce"), this.alpha = r.alpha.onEmit(this, "alpha"), this.tint = r.color.active ? r.color.onEmit(this, "tint") : r.tint.onEmit(this, "tint"), !0;
		},
		update: function(e, t, n) {
			if (this.lifeCurrent <= 0) return this.holdCurrent > 0 ? (this.holdCurrent -= e, this.holdCurrent <= 0) : !0;
			if (this.delayCurrent > 0) return this.delayCurrent -= e, !1;
			this.anims && this.anims.update(0, e);
			var i = this.emitter, o = i.ops, s = 1 - this.lifeCurrent / this.life;
			if (this.lifeT = s, this.x = o.x.onUpdate(this, "x", s, this.x), this.y = o.y.onUpdate(this, "y", s, this.y), i.moveTo) {
				var c = o.moveToX.onUpdate(this, "moveToX", s, i.moveToX), l = o.moveToY.onUpdate(this, "moveToY", s, i.moveToY), u = this.lifeCurrent / 1e3;
				this.velocityX = (c - this.x) / u, this.velocityY = (l - this.y) / u;
			}
			return this.computeVelocity(i, e, t, n, s), this.scaleX = o.scaleX.onUpdate(this, "scaleX", s, this.scaleX), this.scaleY = o.scaleY.active ? o.scaleY.onUpdate(this, "scaleY", s, this.scaleY) : this.scaleX, this.angle = o.rotate.onUpdate(this, "rotate", s, this.angle), this.rotation = a(this.angle), i.getDeathZone(this) ? (this.lifeCurrent = 0, !0) : (this.alpha = r(o.alpha.onUpdate(this, "alpha", s, this.alpha), 0, 1), this.tint = o.color.active ? o.color.onUpdate(this, "color", s, this.tint) : o.tint.onUpdate(this, "tint", s, this.tint), this.lifeCurrent -= e, this.lifeCurrent <= 0 && this.holdCurrent <= 0);
		},
		computeVelocity: function(e, t, n, i, a) {
			var o = e.ops, s = this.velocityX, c = this.velocityY, l = o.accelerationX.onUpdate(this, "accelerationX", a, this.accelerationX), u = o.accelerationY.onUpdate(this, "accelerationY", a, this.accelerationY), d = o.maxVelocityX.onUpdate(this, "maxVelocityX", a, this.maxVelocityX), f = o.maxVelocityY.onUpdate(this, "maxVelocityY", a, this.maxVelocityY);
			this.bounce = o.bounce.onUpdate(this, "bounce", a, this.bounce), s += e.gravityX * n + l * n, c += e.gravityY * n + u * n, s = r(s, -d, d), c = r(c, -f, f), this.velocityX = s, this.velocityY = c, this.x += s * n, this.y += c * n, e.worldMatrix.transformPoint(this.x, this.y, this.worldPosition);
			for (var p = 0; p < i.length; p++) {
				var m = i[p];
				m.active && m.update(this, t, n, a);
			}
		},
		setSizeToFrame: function() {},
		getBounds: function(e) {
			e === void 0 && (e = this.emitter.getWorldTransformMatrix());
			var t = Math.abs(e.scaleX) * this.scaleX, n = Math.abs(e.scaleY) * this.scaleY, r = this.x, i = this.y, a = this.rotation, o = this.frame.width * t / 2, s = this.frame.height * n / 2, c = this.bounds, d = new u(r - o, i - s), f = new u(r + o, i - s), p = new u(r - o, i + s), m = new u(r + o, i + s);
			return a !== 0 && (l(d, r, i, a), l(f, r, i, a), l(p, r, i, a), l(m, r, i, a)), e.transformPoint(d.x, d.y, d), e.transformPoint(f.x, f.y, f), e.transformPoint(p.x, p.y, p), e.transformPoint(m.x, m.y, m), c.x = Math.min(d.x, f.x, p.x, m.x), c.y = Math.min(d.y, f.y, p.y, m.y), c.width = Math.max(d.x, f.x, p.x, m.x) - c.x, c.height = Math.max(d.y, f.y, p.y, m.y) - c.y, c;
		},
		destroy: function() {
			this.anims && this.anims.destroy(), this.anims = null, this.emitter = null, this.texture = null, this.frame = null, this.scene = null;
		}
	});
})), hp = /* @__PURE__ */ e(((e, t) => {
	var n = c(), r = fp(), i = en();
	t.exports = new n({
		Extends: r,
		initialize: function(e, t, n, a, o, s, c, l) {
			o === void 0 && (o = !0), s === void 0 && (s = !0), c === void 0 && (c = !0), l === void 0 && (l = !0), r.call(this, e, t, !0), this.bounds = new i(e, t, n, a), this.collideLeft = o, this.collideRight = s, this.collideTop = c, this.collideBottom = l;
		},
		update: function(e) {
			var t = this.bounds, n = -e.bounce, r = e.worldPosition;
			r.x < t.x && this.collideLeft ? (e.x += t.x - r.x, e.velocityX *= n) : r.x > t.right && this.collideRight && (e.x -= r.x - t.right, e.velocityX *= n), r.y < t.y && this.collideTop ? (e.y += t.y - r.y, e.velocityY *= n) : r.y > t.bottom && this.collideBottom && (e.y -= r.y - t.bottom, e.velocityY *= n);
		}
	});
})), gp = /* @__PURE__ */ e(((e, t) => {
	t.exports = function(e, t) {
		return t.setTo(e.x, e.y, e.width, e.height);
	};
})), _p = /* @__PURE__ */ e(((e, t) => {
	t.exports = new (c())({
		initialize: function(e, t) {
			this.source = e, this.killOnEnter = t;
		},
		willKill: function(e) {
			var t = e.worldPosition, n = this.source.contains(t.x, t.y);
			return n && this.killOnEnter || !n && !this.killOnEnter;
		}
	});
})), vp = /* @__PURE__ */ e(((e, t) => {
	t.exports = new (c())({
		initialize: function(e, t, n, r, i, a) {
			r === void 0 && (r = !1), i === void 0 && (i = !0), a === void 0 && (a = -1), this.source = e, this.points = [], this.quantity = t, this.stepRate = n, this.yoyo = r, this.counter = -1, this.seamless = i, this._length = 0, this._direction = 0, this.total = a, this.updateSource();
		},
		updateSource: function() {
			if (this.points = this.source.getPoints(this.quantity, this.stepRate), this.seamless) {
				var e = this.points[0], t = this.points[this.points.length - 1];
				e.x === t.x && e.y === t.y && this.points.pop();
			}
			var n = this._length;
			return this._length = this.points.length, this._length < n && this.counter > this._length && (this.counter = this._length - 1), this;
		},
		changeSource: function(e) {
			return this.source = e, this.updateSource();
		},
		getPoint: function(e) {
			this._direction === 0 ? (this.counter++, this.counter >= this._length && (this.yoyo ? (this._direction = 1, this.counter = this._length - 1) : this.counter = 0)) : (this.counter--, this.counter === -1 && (this.yoyo ? (this._direction = 0, this.counter = 0) : this.counter = this._length - 1));
			var t = this.points[this.counter];
			t && (e.x = t.x, e.y = t.y);
		}
	});
})), yp = /* @__PURE__ */ e(((e, t) => {
	t.exports = function(e, t) {
		for (var n = 0; n < t.length; n++) if (!e.hasOwnProperty(t[n])) return !1;
		return !0;
	};
})), bp = /* @__PURE__ */ e(((e, t) => {
	t.exports = function(e, t) {
		for (var n = 0; n < t.length; n++) if (e.hasOwnProperty(t[n])) return !0;
		return !1;
	};
})), xp = /* @__PURE__ */ e(((e, t) => {
	t.exports = function(e, t) {
		return e.hasOwnProperty(t);
	};
})), Sp = /* @__PURE__ */ e(((e, t) => {
	var n = kr();
	t.exports = function(e, t, r) {
		var i = e.centerX, a = e.centerY;
		return e.setSize(e.width + t * 2, e.height + r * 2), n(e, i, a);
	};
})), Cp = /* @__PURE__ */ e(((e, t) => {
	t.exports = function(e, t) {
		var n = Math.min(e.x, t.x), r = Math.max(e.right, t.right);
		e.x = n, e.width = r - n;
		var i = Math.min(e.y, t.y), a = Math.max(e.bottom, t.bottom);
		return e.y = i, e.height = a - i, e;
	};
})), wp = /* @__PURE__ */ e(((e, t) => {
	var n = lu();
	t.exports = function(e, t) {
		var r = n(e);
		for (var i in t) r.hasOwnProperty(i) && (r[i] = t[i]);
		return r;
	};
})), Tp = /* @__PURE__ */ e(((e, t) => {
	var n = c(), r = K();
	t.exports = new n({
		initialize: function(e) {
			this.source = e, this._tempVec = new r(), this.total = -1;
		},
		getPoint: function(e) {
			var t = this._tempVec;
			this.source.getRandomPoint(t), e.x = t.x, e.y = t.y;
		}
	});
})), Ep = /* @__PURE__ */ e(((e, t) => {
	t.exports = function(e, t) {
		return e.width <= 0 || e.height <= 0 || t.width <= 0 || t.height <= 0 ? !1 : !(e.right < t.x || e.bottom < t.y || e.x > t.right || e.y > t.bottom);
	};
})), Dp = /* @__PURE__ */ e(((e, t) => {
	var n = Ep(), r = Wn(), i = Z(), a = new r(), o = new r(), s = new r(), c = new r();
	t.exports = function(e, t, r, l) {
		var u = e.pipelines.set(t.pipeline), d = a, f = o, p = s, m = c;
		l ? (m.loadIdentity(), m.multiply(l), m.translate(t.x, t.y), m.rotate(t.rotation), m.scale(t.scaleX, t.scaleY)) : m.applyITRS(t.x, t.y, t.rotation, t.scaleX, t.scaleY);
		var h = i.getTintAppendFloatAlpha, g = r.alpha, _ = t.alpha;
		e.pipelines.preBatch(t);
		var v = t.alive, y = v.length, b = t.viewBounds;
		if (!(y === 0 || b && !n(b, r.worldView))) {
			t.sortCallback && t.depthSort(), r.addToRenderList(t), d.copyFrom(r.matrix), d.multiplyWithOffset(m, -r.scrollX * t.scrollFactorX, -r.scrollY * t.scrollFactorY), e.setBlendMode(t.blendMode), t.mask && (t.mask.preRenderWebGL(e, t, r), e.pipelines.set(t.pipeline));
			for (var x = t.tintFill, S, C, w = 0; w < y; w++) {
				var T = v[w], E = T.alpha * _ * g;
				if (!(E <= 0 || T.scaleX === 0 || T.scaleY === 0)) {
					p.applyITRS(T.x, T.y, T.rotation, T.scaleX, T.scaleY), p.e = T.x, p.f = T.y, d.multiply(p, f);
					var D = T.frame;
					D.glTexture !== C && (C = D.glTexture, S = u.setGameObject(t, D));
					var O = -D.halfWidth, k = -D.halfHeight, A = f.setQuad(O, k, O + D.width, k + D.height), j = h(T.tint, E);
					u.shouldFlush(6) && (u.flush(), S = u.setGameObject(t, D)), u.batchQuad(t, A[0], A[1], A[2], A[3], A[4], A[5], A[6], A[7], D.u0, D.v0, D.u1, D.v1, j, j, j, j, x, C, S);
				}
			}
			t.mask && t.mask.postRenderWebGL(e, r), e.pipelines.postBatch(t);
		}
	};
})), Op = /* @__PURE__ */ e(((e, t) => {
	var n = Ep(), r = Wn(), i = new r(), a = new r(), o = new r(), s = new r();
	t.exports = function(e, t, r, c) {
		var l = i, u = a, d = o, f = s;
		c ? (f.loadIdentity(), f.multiply(c), f.translate(t.x, t.y), f.rotate(t.rotation), f.scale(t.scaleX, t.scaleY)) : f.applyITRS(t.x, t.y, t.rotation, t.scaleX, t.scaleY);
		var p = e.currentContext, m = r.roundPixels, h = r.alpha, g = t.alpha, _ = t.alive, v = _.length, y = t.viewBounds;
		if (!(!t.visible || v === 0 || y && !n(y, r.worldView))) {
			t.sortCallback && t.depthSort(), r.addToRenderList(t);
			var b = t.scrollFactorX, x = t.scrollFactorY;
			p.save(), p.globalCompositeOperation = e.blendModes[t.blendMode];
			for (var S = 0; S < v; S++) {
				var C = _[S], w = C.alpha * g * h;
				if (!(w <= 0 || C.scaleX === 0 || C.scaleY === 0)) {
					d.applyITRS(C.x, C.y, C.rotation, C.scaleX, C.scaleY), l.copyFrom(r.matrix), l.multiplyWithOffset(f, -r.scrollX * b, -r.scrollY * x), d.e = C.x, d.f = C.y, l.multiply(d, u);
					var T = C.frame, E = T.canvasData;
					if (E.width > 0 && E.height > 0) {
						var D = -T.halfWidth, O = -T.halfHeight;
						p.globalAlpha = w, p.save(), u.setToContext(p), m && (D = Math.round(D), O = Math.round(O)), p.imageSmoothingEnabled = !T.source.scaleMode, p.drawImage(T.source.image, E.x, E.y, E.width, E.height, D, O, E.width, E.height), p.restore();
					}
				}
			}
			p.restore();
		}
	};
})), kp = /* @__PURE__ */ e(((e, t) => {
	var n = X(), r = n, i = n;
	r = Dp(), i = Op(), t.exports = {
		renderWebGL: r,
		renderCanvas: i
	};
})), Ap = /* @__PURE__ */ e(((e, t) => {
	var n = c(), r = Zn(), i = Un(), a = gp(), o = _p(), s = vp(), l = ap(), u = ip(), d = dp(), f = Vu(), p = V(), m = We(), h = pp(), g = yp(), _ = bp(), v = xp(), y = Sp(), b = Bd(), x = Cp(), S = wp(), C = mp(), w = hp(), T = Tp(), E = en(), D = Ep(), O = nt(), k = kp(), A = bt(), j = Wn(), M = K(), N = Kn(), P = /* @__PURE__ */ "active.advance.blendMode.colorEase.deathCallback.deathCallbackScope.duration.emitCallback.emitCallbackScope.follow.frequency.gravityX.gravityY.maxAliveParticles.maxParticles.name.emitting.particleBringToTop.particleClass.radial.sortCallback.sortOrderAsc.sortProperty.stopAfter.tintFill.timeScale.trackVisible.visible".split("."), F = [
		"accelerationX",
		"accelerationY",
		"alpha",
		"angle",
		"bounce",
		"color",
		"delay",
		"hold",
		"lifespan",
		"maxVelocityX",
		"maxVelocityY",
		"moveToX",
		"moveToY",
		"quantity",
		"rotate",
		"scaleX",
		"scaleY",
		"speedX",
		"speedY",
		"tint",
		"x",
		"y"
	];
	t.exports = new n({
		Extends: f,
		Mixins: [
			r.AlphaSingle,
			r.BlendMode,
			r.Depth,
			r.Mask,
			r.Pipeline,
			r.PostPipeline,
			r.ScrollFactor,
			r.Texture,
			r.Transform,
			r.Visible,
			k
		],
		initialize: function(e, t, n, r, i) {
			f.call(this, e, "ParticleEmitter"), this.particleClass = C, this.config = null, this.ops = {
				accelerationX: new u("accelerationX", 0),
				accelerationY: new u("accelerationY", 0),
				alpha: new u("alpha", 1),
				angle: new u("angle", {
					min: 0,
					max: 360
				}, !0),
				bounce: new u("bounce", 0),
				color: new l("color"),
				delay: new u("delay", 0, !0),
				hold: new u("hold", 0, !0),
				lifespan: new u("lifespan", 1e3, !0),
				maxVelocityX: new u("maxVelocityX", 1e4),
				maxVelocityY: new u("maxVelocityY", 1e4),
				moveToX: new u("moveToX", 0),
				moveToY: new u("moveToY", 0),
				quantity: new u("quantity", 1, !0),
				rotate: new u("rotate", 0),
				scaleX: new u("scaleX", 1),
				scaleY: new u("scaleY", 1),
				speedX: new u("speedX", 0, !0),
				speedY: new u("speedY", 0, !0),
				tint: new u("tint", 16777215),
				x: new u("x", 0),
				y: new u("y", 0)
			}, this.radial = !0, this.gravityX = 0, this.gravityY = 0, this.acceleration = !1, this.moveTo = !1, this.emitCallback = null, this.emitCallbackScope = null, this.deathCallback = null, this.deathCallbackScope = null, this.maxParticles = 0, this.maxAliveParticles = 0, this.stopAfter = 0, this.duration = 0, this.frequency = 0, this.emitting = !0, this.particleBringToTop = !0, this.timeScale = 1, this.emitZones = [], this.deathZones = [], this.viewBounds = null, this.follow = null, this.followOffset = new M(), this.trackVisible = !1, this.frames = [], this.randomFrame = !0, this.frameQuantity = 1, this.anims = [], this.randomAnim = !0, this.animQuantity = 1, this.dead = [], this.alive = [], this.counters = /* @__PURE__ */ new Float32Array(10), this.skipping = !1, this.worldMatrix = new j(), this.sortProperty = "", this.sortOrderAsc = !0, this.sortCallback = this.depthSortCallback, this.processors = new b(this), this.tintFill = !1, this.initPipeline(), this.initPostPipeline(), this.setPosition(t, n), this.setTexture(r), i && this.setConfig(i);
		},
		addedToScene: function() {
			this.scene.sys.updateList.add(this);
		},
		removedFromScene: function() {
			this.scene.sys.updateList.remove(this);
		},
		setConfig: function(e) {
			if (!e) return this;
			this.config = e;
			var t = 0, n = "", r = this.ops;
			for (t = 0; t < F.length; t++) n = F[t], r[n].loadConfig(e);
			for (t = 0; t < P.length; t++) n = P[t], v(e, n) && (this[n] = p(e, n));
			if (this.acceleration = this.accelerationX !== 0 || this.accelerationY !== 0, this.moveTo = g(e, ["moveToX", "moveToY"]), v(e, "speed") && (r.speedX.loadConfig(e, "speed"), r.speedY.active = !1), (_(e, ["speedX", "speedY"]) || this.moveTo) && (this.radial = !1), v(e, "scale") && (r.scaleX.loadConfig(e, "scale"), r.scaleY.active = !1), v(e, "callbackScope")) {
				var i = p(e, "callbackScope", null);
				this.emitCallbackScope = i, this.deathCallbackScope = i;
			}
			if (v(e, "emitZone") && this.addEmitZone(e.emitZone), v(e, "deathZone") && this.addDeathZone(e.deathZone), v(e, "bounds")) {
				var a = this.addParticleBounds(e.bounds);
				a.collideLeft = p(e, "collideLeft", !0), a.collideRight = p(e, "collideRight", !0), a.collideTop = p(e, "collideTop", !0), a.collideBottom = p(e, "collideBottom", !0);
			}
			return v(e, "followOffset") && this.followOffset.setFromObject(p(e, "followOffset", 0)), v(e, "texture") && this.setTexture(e.texture), v(e, "frame") ? this.setEmitterFrame(e.frame) : v(e, "anim") && this.setAnim(e.anim), v(e, "reserve") && this.reserve(e.reserve), v(e, "advance") && this.fastForward(e.advance), this.resetCounters(this.frequency, this.emitting), this.emitting && this.emit(d.START, this), this;
		},
		updateConfig: function(e) {
			return e && (this.config ? this.setConfig(S(this.config, e)) : this.setConfig(e)), this;
		},
		toJSON: function() {
			var e = i(this), t = 0, n = "";
			for (t = 0; t < P.length; t++) n = P[t], e[n] = this[n];
			var r = this.ops;
			for (t = 0; t < F.length; t++) n = F[t], r[n] && (e[n] = r[n].toJSON());
			return r.speedY.active || (delete e.speedX, e.speed = r.speedX.toJSON()), this.scaleX === this.scaleY && (delete e.scaleX, delete e.scaleY, e.scale = r.scaleX.toJSON()), e;
		},
		resetCounters: function(e, t) {
			var n = this.counters;
			n.fill(0), n[0] = e, t && (n[5] = 1);
		},
		startFollow: function(e, t, n, r) {
			return t === void 0 && (t = 0), n === void 0 && (n = 0), r === void 0 && (r = !1), this.follow = e, this.followOffset.set(t, n), this.trackVisible = r, this;
		},
		stopFollow: function() {
			return this.follow = null, this.followOffset.set(0, 0), this.trackVisible = !1, this;
		},
		getFrame: function() {
			var e = this.frames, t = e.length, n;
			return t === 1 ? n = e[0] : this.randomFrame ? n = m(e) : (n = e[this.currentFrame], this.frameCounter++, this.frameCounter === this.frameQuantity && (this.frameCounter = 0, this.currentFrame++, this.currentFrame === t && (this.currentFrame = 0))), this.texture.get(n);
		},
		setEmitterFrame: function(e, t, n) {
			t === void 0 && (t = !0), n === void 0 && (n = 1), this.randomFrame = t, this.frameQuantity = n, this.currentFrame = 0;
			var r = typeof e;
			if (this.frames.length = 0, Array.isArray(e)) this.frames = this.frames.concat(e);
			else if (r === "string" || r === "number") this.frames.push(e);
			else if (r === "object") {
				var i = e;
				e = p(i, "frames", null), e && (this.frames = this.frames.concat(e));
				var a = p(i, "cycle", !1);
				this.randomFrame = !a, this.frameQuantity = p(i, "quantity", n);
			}
			return this.frames.length === 1 && (this.frameQuantity = 1, this.randomFrame = !1), this;
		},
		getAnim: function() {
			var e = this.anims, t = e.length;
			if (t === 0) return null;
			if (t === 1) return e[0];
			if (this.randomAnim) return m(e);
			var n = e[this.currentAnim];
			return this.animCounter++, this.animCounter >= this.animQuantity && (this.animCounter = 0, this.currentAnim = N(this.currentAnim + 1, 0, t)), n;
		},
		setAnim: function(e, t, n) {
			t === void 0 && (t = !0), n === void 0 && (n = 1), this.randomAnim = t, this.animQuantity = n, this.currentAnim = 0;
			var r = typeof e;
			if (this.anims.length = 0, Array.isArray(e)) this.anims = this.anims.concat(e);
			else if (r === "string") this.anims.push(e);
			else if (r === "object") {
				var i = e;
				e = p(i, "anims", null), e && (this.anims = this.anims.concat(e));
				var a = p(i, "cycle", !1);
				this.randomAnim = !a, this.animQuantity = p(i, "quantity", n);
			}
			return this.anims.length === 1 && (this.animQuantity = 1, this.randomAnim = !1), this;
		},
		setRadial: function(e) {
			return e === void 0 && (e = !0), this.radial = e, this;
		},
		addParticleBounds: function(e, t, n, r, i, a, o, s) {
			if (typeof e == "object") {
				var c = e;
				e = c.x, t = c.y, n = v(c, "w") ? c.w : c.width, r = v(c, "h") ? c.h : c.height;
			}
			return this.addParticleProcessor(new w(e, t, n, r, i, a, o, s));
		},
		setParticleSpeed: function(e, t) {
			return t === void 0 && (t = e), this.ops.speedX.onChange(e), e === t ? this.ops.speedY.active = !1 : this.ops.speedY.onChange(t), this.radial = !0, this;
		},
		setParticleScale: function(e, t) {
			return e === void 0 && (e = 1), t === void 0 && (t = e), this.ops.scaleX.onChange(e), this.ops.scaleY.onChange(t), this;
		},
		setParticleGravity: function(e, t) {
			return this.gravityX = e, this.gravityY = t, this;
		},
		setParticleAlpha: function(e) {
			return this.ops.alpha.onChange(e), this;
		},
		setParticleTint: function(e) {
			return this.ops.tint.onChange(e), this;
		},
		setEmitterAngle: function(e) {
			return this.ops.angle.onChange(e), this;
		},
		setParticleLifespan: function(e) {
			return this.ops.lifespan.onChange(e), this;
		},
		setQuantity: function(e) {
			return this.quantity = e, this;
		},
		setFrequency: function(e, t) {
			return this.frequency = e, this.flowCounter = e > 0 ? e : 0, t && (this.quantity = t), this;
		},
		addDeathZone: function(e) {
			Array.isArray(e) || (e = [e]);
			for (var t, n = [], r = 0; r < e.length; r++) if (t = e[r], t instanceof o) n.push(t);
			else if (typeof t.contains == "function") t = new o(t, !0), n.push(t);
			else {
				var i = p(t, "type", "onEnter"), a = p(t, "source", null);
				a && typeof a.contains == "function" && (t = new o(a, i === "onEnter"), n.push(t));
			}
			return this.deathZones = this.deathZones.concat(n), n;
		},
		removeDeathZone: function(e) {
			return O(this.deathZones, e), this;
		},
		clearDeathZones: function() {
			return this.deathZones.length = 0, this;
		},
		addEmitZone: function(e) {
			Array.isArray(e) || (e = [e]);
			for (var t, n = [], r = 0; r < e.length; r++) if (t = e[r], t instanceof T || t instanceof s) n.push(t);
			else {
				var i = p(t, "source", null);
				if (i) {
					var a = p(t, "type", "random");
					a === "random" && typeof i.getRandomPoint == "function" ? (t = new T(i), n.push(t)) : a === "edge" && typeof i.getPoints == "function" && (t = new s(i, p(t, "quantity", 1), p(t, "stepRate", 0), p(t, "yoyo", !1), p(t, "seamless", !0), p(t, "total", -1)), n.push(t));
				}
			}
			return this.emitZones = this.emitZones.concat(n), n;
		},
		removeEmitZone: function(e) {
			return O(this.emitZones, e), this.zoneIndex = 0, this;
		},
		clearEmitZones: function() {
			return this.emitZones.length = 0, this.zoneIndex = 0, this;
		},
		getEmitZone: function(e) {
			var t = this.emitZones, n = t.length;
			if (n !== 0) {
				var r = t[this.zoneIndex];
				r.getPoint(e), r.total > -1 && (this.zoneTotal++, this.zoneTotal === r.total && (this.zoneTotal = 0, this.zoneIndex++, this.zoneIndex === n && (this.zoneIndex = 0)));
			}
		},
		getDeathZone: function(e) {
			for (var t = this.deathZones, n = 0; n < t.length; n++) {
				var r = t[n];
				if (r.willKill(e)) return this.emit(d.DEATH_ZONE, this, e, r), !0;
			}
			return !1;
		},
		setEmitZone: function(e) {
			var t = isFinite(e) ? e : this.emitZones.indexOf(e);
			return t >= 0 && (this.zoneIndex = t), this;
		},
		addParticleProcessor: function(e) {
			return this.processors.exists(e) || (e.emitter && e.emitter.removeParticleProcessor(e), this.processors.add(e), e.emitter = this), e;
		},
		removeParticleProcessor: function(e) {
			return this.processors.exists(e) && (this.processors.remove(e, !0), e.emitter = null), e;
		},
		getProcessors: function() {
			return this.processors.getAll("active", !0);
		},
		createGravityWell: function(e) {
			return this.addParticleProcessor(new h(e));
		},
		reserve: function(e) {
			var t = this.dead;
			if (this.maxParticles > 0) {
				var n = this.getParticleCount();
				n + e > this.maxParticles && (e = this.maxParticles - (n + e));
			}
			for (var r = 0; r < e; r++) t.push(new this.particleClass(this));
			return this;
		},
		getAliveParticleCount: function() {
			return this.alive.length;
		},
		getDeadParticleCount: function() {
			return this.dead.length;
		},
		getParticleCount: function() {
			return this.getAliveParticleCount() + this.getDeadParticleCount();
		},
		atLimit: function() {
			return this.maxParticles > 0 && this.getParticleCount() >= this.maxParticles || this.maxAliveParticles > 0 && this.getAliveParticleCount() >= this.maxAliveParticles;
		},
		onParticleEmit: function(e, t) {
			return e === void 0 ? (this.emitCallback = null, this.emitCallbackScope = null) : typeof e == "function" && (this.emitCallback = e, t && (this.emitCallbackScope = t)), this;
		},
		onParticleDeath: function(e, t) {
			return e === void 0 ? (this.deathCallback = null, this.deathCallbackScope = null) : typeof e == "function" && (this.deathCallback = e, t && (this.deathCallbackScope = t)), this;
		},
		killAll: function() {
			for (var e = this.dead, t = this.alive; t.length > 0;) e.push(t.pop());
			return this;
		},
		forEachAlive: function(e, t) {
			for (var n = this.alive, r = n.length, i = 0; i < r; i++) e.call(t, n[i], this);
			return this;
		},
		forEachDead: function(e, t) {
			for (var n = this.dead, r = n.length, i = 0; i < r; i++) e.call(t, n[i], this);
			return this;
		},
		start: function(e, t) {
			return e === void 0 && (e = 0), this.emitting || (e > 0 && this.fastForward(e), this.emitting = !0, this.resetCounters(this.frequency, !0), t !== void 0 && (this.duration = Math.abs(t)), this.emit(d.START, this)), this;
		},
		stop: function(e) {
			return e === void 0 && (e = !1), this.emitting && (this.emitting = !1, e && this.killAll(), this.emit(d.STOP, this)), this;
		},
		pause: function() {
			return this.active = !1, this;
		},
		resume: function() {
			return this.active = !0, this;
		},
		setSortProperty: function(e, t) {
			return e === void 0 && (e = ""), t === void 0 && (t = this.true), this.sortProperty = e, this.sortOrderAsc = t, this.sortCallback = this.depthSortCallback, this;
		},
		setSortCallback: function(e) {
			return e = this.sortProperty === "" ? null : this.depthSortCallback, this.sortCallback = e, this;
		},
		depthSort: function() {
			return A(this.alive, this.sortCallback.bind(this)), this;
		},
		depthSortCallback: function(e, t) {
			var n = this.sortProperty;
			return this.sortOrderAsc ? e[n] - t[n] : t[n] - e[n];
		},
		flow: function(e, t, n) {
			return t === void 0 && (t = 1), this.emitting = !1, this.frequency = e, this.quantity = t, n !== void 0 && (this.stopAfter = n), this.start();
		},
		explode: function(e, t, n) {
			this.frequency = -1, this.resetCounters(-1, !0);
			var r = this.emitParticle(e, t, n);
			return this.emit(d.EXPLODE, this, r), r;
		},
		emitParticleAt: function(e, t, n) {
			return this.emitParticle(n, e, t);
		},
		emitParticle: function(e, t, n) {
			if (!this.atLimit()) {
				e === void 0 && (e = this.ops.quantity.onEmit());
				for (var r = this.dead, i = this.stopAfter, a = this.follow ? this.follow.x + this.followOffset.x : t, o = this.follow ? this.follow.y + this.followOffset.y : n, s = 0; s < e; s++) {
					var c = r.pop();
					if (c ||= new this.particleClass(this), c.fire(a, o) ? (this.particleBringToTop ? this.alive.push(c) : this.alive.unshift(c), this.emitCallback && this.emitCallback.call(this.emitCallbackScope, c, this)) : this.dead.push(c), i > 0 && (this.stopCounter++, this.stopCounter >= i) || this.atLimit()) break;
				}
				return c;
			}
		},
		fastForward: function(e, t) {
			t === void 0 && (t = 1e3 / 60);
			var n = 0;
			for (this.skipping = !0; n < Math.abs(e);) this.preUpdate(0, t), n += t;
			return this.skipping = !1, this;
		},
		preUpdate: function(e, t) {
			t *= this.timeScale;
			var n = t / 1e3;
			this.trackVisible && (this.visible = this.follow.visible), this.getWorldTransformMatrix(this.worldMatrix);
			var r = this.getProcessors(), i = this.alive, a = this.dead, o = 0, s = [], c = i.length;
			for (o = 0; o < c; o++) {
				var l = i[o];
				l.update(t, n, r) && s.push({
					index: o,
					particle: l
				});
			}
			if (c = s.length, c > 0) {
				var u = this.deathCallback, f = this.deathCallbackScope;
				for (o = c - 1; o >= 0; o--) {
					var p = s[o];
					i.splice(p.index, 1), a.push(p.particle), u && u.call(f, p.particle), p.particle.setPosition();
				}
			}
			if (!this.emitting && !this.skipping) this.completeFlag === 1 && i.length === 0 && (this.completeFlag = 0, this.emit(d.COMPLETE, this));
			else {
				if (this.frequency === 0) this.emitParticle();
				else if (this.frequency > 0) for (this.flowCounter -= t; this.flowCounter <= 0;) this.emitParticle(), this.flowCounter += this.frequency;
				this.skipping || (this.duration > 0 && (this.elapsed += t, this.elapsed >= this.duration && this.stop()), this.stopAfter > 0 && this.stopCounter >= this.stopAfter && this.stop());
			}
		},
		overlap: function(e) {
			for (var t = this.getWorldTransformMatrix(), n = this.alive, r = n.length, i = [], a = 0; a < r; a++) {
				var o = n[a];
				D(e, o.getBounds(t)) && i.push(o);
			}
			return i;
		},
		getBounds: function(e, t, n, r) {
			e === void 0 && (e = 0), t === void 0 && (t = 0), n === void 0 && (n = 1e3 / 60), r === void 0 && (r = new E());
			var i = this.getWorldTransformMatrix(), o, s, c = this.alive, l = !1;
			if (r.setTo(0, 0, 0, 0), t > 0) {
				var u = 0;
				for (this.skipping = !0; u < Math.abs(t);) {
					for (this.preUpdate(0, n), o = 0; o < c.length; o++) s = c[o].getBounds(i), l ? x(r, s) : (l = !0, a(s, r));
					u += n;
				}
				this.skipping = !1;
			} else for (o = 0; o < c.length; o++) s = c[o].getBounds(i), l ? x(r, s) : (l = !0, a(s, r));
			return e > 0 && y(r, e, e), r;
		},
		createEmitter: function() {
			throw Error("createEmitter removed. See ParticleEmitter docs for info");
		},
		particleX: {
			get: function() {
				return this.ops.x.current;
			},
			set: function(e) {
				this.ops.x.onChange(e);
			}
		},
		particleY: {
			get: function() {
				return this.ops.y.current;
			},
			set: function(e) {
				this.ops.y.onChange(e);
			}
		},
		accelerationX: {
			get: function() {
				return this.ops.accelerationX.current;
			},
			set: function(e) {
				this.ops.accelerationX.onChange(e);
			}
		},
		accelerationY: {
			get: function() {
				return this.ops.accelerationY.current;
			},
			set: function(e) {
				this.ops.accelerationY.onChange(e);
			}
		},
		maxVelocityX: {
			get: function() {
				return this.ops.maxVelocityX.current;
			},
			set: function(e) {
				this.ops.maxVelocityX.onChange(e);
			}
		},
		maxVelocityY: {
			get: function() {
				return this.ops.maxVelocityY.current;
			},
			set: function(e) {
				this.ops.maxVelocityY.onChange(e);
			}
		},
		speed: {
			get: function() {
				return this.ops.speedX.current;
			},
			set: function(e) {
				this.ops.speedX.onChange(e), this.ops.speedY.onChange(e);
			}
		},
		speedX: {
			get: function() {
				return this.ops.speedX.current;
			},
			set: function(e) {
				this.ops.speedX.onChange(e);
			}
		},
		speedY: {
			get: function() {
				return this.ops.speedY.current;
			},
			set: function(e) {
				this.ops.speedY.onChange(e);
			}
		},
		moveToX: {
			get: function() {
				return this.ops.moveToX.current;
			},
			set: function(e) {
				this.ops.moveToX.onChange(e);
			}
		},
		moveToY: {
			get: function() {
				return this.ops.moveToY.current;
			},
			set: function(e) {
				this.ops.moveToY.onChange(e);
			}
		},
		bounce: {
			get: function() {
				return this.ops.bounce.current;
			},
			set: function(e) {
				this.ops.bounce.onChange(e);
			}
		},
		particleScaleX: {
			get: function() {
				return this.ops.scaleX.current;
			},
			set: function(e) {
				this.ops.scaleX.onChange(e);
			}
		},
		particleScaleY: {
			get: function() {
				return this.ops.scaleY.current;
			},
			set: function(e) {
				this.ops.scaleY.onChange(e);
			}
		},
		particleColor: {
			get: function() {
				return this.ops.color.current;
			},
			set: function(e) {
				this.ops.color.onChange(e);
			}
		},
		colorEase: {
			get: function() {
				return this.ops.color.easeName;
			},
			set: function(e) {
				this.ops.color.setEase(e);
			}
		},
		particleTint: {
			get: function() {
				return this.ops.tint.current;
			},
			set: function(e) {
				this.ops.tint.onChange(e);
			}
		},
		particleAlpha: {
			get: function() {
				return this.ops.alpha.current;
			},
			set: function(e) {
				this.ops.alpha.onChange(e);
			}
		},
		lifespan: {
			get: function() {
				return this.ops.lifespan.current;
			},
			set: function(e) {
				this.ops.lifespan.onChange(e);
			}
		},
		particleAngle: {
			get: function() {
				return this.ops.angle.current;
			},
			set: function(e) {
				this.ops.angle.onChange(e);
			}
		},
		particleRotate: {
			get: function() {
				return this.ops.rotate.current;
			},
			set: function(e) {
				this.ops.rotate.onChange(e);
			}
		},
		quantity: {
			get: function() {
				return this.ops.quantity.current;
			},
			set: function(e) {
				this.ops.quantity.onChange(e);
			}
		},
		delay: {
			get: function() {
				return this.ops.delay.current;
			},
			set: function(e) {
				this.ops.delay.onChange(e);
			}
		},
		hold: {
			get: function() {
				return this.ops.hold.current;
			},
			set: function(e) {
				this.ops.hold.onChange(e);
			}
		},
		flowCounter: {
			get: function() {
				return this.counters[0];
			},
			set: function(e) {
				this.counters[0] = e;
			}
		},
		frameCounter: {
			get: function() {
				return this.counters[1];
			},
			set: function(e) {
				this.counters[1] = e;
			}
		},
		animCounter: {
			get: function() {
				return this.counters[2];
			},
			set: function(e) {
				this.counters[2] = e;
			}
		},
		elapsed: {
			get: function() {
				return this.counters[3];
			},
			set: function(e) {
				this.counters[3] = e;
			}
		},
		stopCounter: {
			get: function() {
				return this.counters[4];
			},
			set: function(e) {
				this.counters[4] = e;
			}
		},
		completeFlag: {
			get: function() {
				return this.counters[5];
			},
			set: function(e) {
				this.counters[5] = e;
			}
		},
		zoneIndex: {
			get: function() {
				return this.counters[6];
			},
			set: function(e) {
				this.counters[6] = e;
			}
		},
		zoneTotal: {
			get: function() {
				return this.counters[7];
			},
			set: function(e) {
				this.counters[7] = e;
			}
		},
		currentFrame: {
			get: function() {
				return this.counters[8];
			},
			set: function(e) {
				this.counters[8] = e;
			}
		},
		currentAnim: {
			get: function() {
				return this.counters[9];
			},
			set: function(e) {
				this.counters[9] = e;
			}
		},
		preDestroy: function() {
			this.texture = null, this.frames = null, this.anims = null, this.emitCallback = null, this.emitCallbackScope = null, this.deathCallback = null, this.deathCallbackScope = null, this.emitZones = null, this.deathZones = null, this.bounds = null, this.follow = null, this.counters = null;
			var e, t = this.ops;
			for (e = 0; e < F.length; e++) t[F[e]].destroy();
			for (e = 0; e < this.alive.length; e++) this.alive[e].destroy();
			for (e = 0; e < this.dead.length; e++) this.dead[e].destroy();
			this.ops = null, this.alive = [], this.dead = [], this.worldMatrix.destroy();
		}
	});
})), jp = /* @__PURE__ */ e(((e, t) => {
	t.exports = {
		DeathZone: _p(),
		EdgeZone: vp(),
		RandomZone: Tp()
	};
})), Mp = /* @__PURE__ */ e(((e, t) => {
	t.exports = {
		EmitterColorOp: ap(),
		EmitterOp: ip(),
		Events: dp(),
		GravityWell: pp(),
		Particle: mp(),
		ParticleBounds: hp(),
		ParticleEmitter: Ap(),
		ParticleProcessor: fp(),
		Zones: jp()
	};
})), Np = /* @__PURE__ */ e((() => {
	var e = uf();
	Y().register("graphics", function(t) {
		return this.displayList.add(new e(this.scene, t));
	});
})), Pp = /* @__PURE__ */ e((() => {
	var e = Gu();
	Y().register("image", function(t, n, r, i) {
		return this.displayList.add(new e(this.scene, t, n, r, i));
	});
})), Fp = /* @__PURE__ */ e((() => {
	var e = mf();
	Y().register("layer", function(t) {
		return this.displayList.add(new e(this.scene, t));
	});
})), Ip = /* @__PURE__ */ e((() => {
	var e = Y(), t = vf();
	e.register("sprite", function(e, n, r, i) {
		return this.displayList.add(new t(this.scene, e, n, r, i));
	});
})), Lp = /* @__PURE__ */ e((() => {
	var e = Ef();
	Y().register("text", function(t, n, r, i) {
		return this.displayList.add(new e(this.scene, t, n, r, i));
	});
})), Rp = /* @__PURE__ */ e((() => {
	var e = jf();
	Y().register("container", function(t, n, r) {
		return this.displayList.add(new e(this.scene, t, n, r));
	});
})), zp = /* @__PURE__ */ e((() => {
	var e = Ff();
	Y().register("tileSprite", function(t, n, r, i, a, o) {
		return this.displayList.add(new e(this.scene, t, n, r, i, a, o));
	});
})), Bp = /* @__PURE__ */ e((() => {
	var e = Y(), t = Wf();
	e.register("rectangle", function(e, n, r, i, a, o) {
		return this.displayList.add(new t(this.scene, e, n, r, i, a, o));
	});
})), Vp = /* @__PURE__ */ e((() => {
	var e = tp(), t = Y();
	t.register("arc", function(t, n, r, i, a, o, s, c) {
		return this.displayList.add(new e(this.scene, t, n, r, i, a, o, s, c));
	}), t.register("circle", function(t, n, r, i, a) {
		return this.displayList.add(new e(this.scene, t, n, r, 0, 360, !1, i, a));
	});
})), Hp = /* @__PURE__ */ e((() => {
	var e = Y(), t = Ap();
	e.register("particles", function(e, n, r, i) {
		return e !== void 0 && typeof e == "string" && console.warn("ParticleEmitterManager was removed in Phaser 3.60. See documentation for details"), this.displayList.add(new t(this.scene, e, n, r, i));
	});
})), Up = /* @__PURE__ */ e((() => {
	var e = Wl(), t = uf();
	e.register("graphics", function(e, n) {
		e === void 0 && (e = {}), n !== void 0 && (e.add = n);
		var r = new t(this.scene, e);
		return e.add && this.scene.sys.displayList.add(r), r;
	});
})), Wp = /* @__PURE__ */ e((() => {
	var e = Jd(), t = Wl(), n = qd(), r = Gu();
	t.register("image", function(t, i) {
		t === void 0 && (t = {});
		var a = n(t, "key", null), o = n(t, "frame", null), s = new r(this.scene, 0, 0, a, o);
		return i !== void 0 && (t.add = i), e(this.scene, s, t), s;
	});
})), Gp = /* @__PURE__ */ e((() => {
	var e = Jd(), t = mf(), n = Wl(), r = qd();
	n.register("layer", function(n, i) {
		n === void 0 && (n = {});
		var a = r(n, "children", null), o = new t(this.scene, a);
		return i !== void 0 && (n.add = i), e(this.scene, o, n), o;
	});
})), Kp = /* @__PURE__ */ e((() => {
	var e = Jd(), t = Yd(), n = Wl(), r = qd(), i = vf();
	n.register("sprite", function(n, a) {
		n === void 0 && (n = {});
		var o = r(n, "key", null), s = r(n, "frame", null), c = new i(this.scene, 0, 0, o, s);
		return a !== void 0 && (n.add = a), e(this.scene, c, n), t(c, n), c;
	});
})), qp = /* @__PURE__ */ e((() => {
	var e = Jd(), t = Wl(), n = qd(), r = Ef();
	t.register("text", function(t, i) {
		t === void 0 && (t = {});
		var a = n(t, "text", ""), o = n(t, "style", null), s = n(t, "padding", null);
		s !== null && (o.padding = s);
		var c = new r(this.scene, 0, 0, a, o);
		return i !== void 0 && (t.add = i), e(this.scene, c, t), c.autoRound = n(t, "autoRound", !0), c.resolution = n(t, "resolution", 1), c;
	});
})), Jp = /* @__PURE__ */ e(((e, t) => {
	t.exports = function(e, t) {
		return function(n, r, i, a) {
			var o = e.getPixelAlpha(r, i, a.texture.key, a.frame.name);
			return o && o >= t;
		};
	};
})), Yp = /* @__PURE__ */ e(((e, t) => {
	t.exports = function(e, t, n) {
		return {
			gameObject: e,
			enabled: !0,
			draggable: !1,
			dropZone: !1,
			cursor: !1,
			target: null,
			camera: null,
			hitArea: t,
			hitAreaCallback: n,
			hitAreaDebug: null,
			customHitArea: !1,
			localX: 0,
			localY: 0,
			dragState: 0,
			dragStartX: 0,
			dragStartY: 0,
			dragStartXGlobal: 0,
			dragStartYGlobal: 0,
			dragStartCamera: null,
			dragX: 0,
			dragY: 0
		};
	};
})), Xp = /* @__PURE__ */ e(((e, t) => {
	t.exports = new (c())({
		initialize: function(e, t) {
			this.pad = e, this.events = e.events, this.index = t, this.value = 0, this.threshold = .1;
		},
		update: function(e) {
			this.value = e;
		},
		getValue: function() {
			return Math.abs(this.value) < this.threshold ? 0 : this.value;
		},
		destroy: function() {
			this.pad = null, this.events = null;
		}
	});
})), Zp = /* @__PURE__ */ e(((e, t) => {
	t.exports = "down";
})), Qp = /* @__PURE__ */ e(((e, t) => {
	t.exports = "up";
})), $p = /* @__PURE__ */ e(((e, t) => {
	t.exports = "connected";
})), em = /* @__PURE__ */ e(((e, t) => {
	t.exports = "disconnected";
})), tm = /* @__PURE__ */ e(((e, t) => {
	t.exports = "down";
})), nm = /* @__PURE__ */ e(((e, t) => {
	t.exports = "up";
})), rm = /* @__PURE__ */ e(((e, t) => {
	t.exports = {
		BUTTON_DOWN: Zp(),
		BUTTON_UP: Qp(),
		CONNECTED: $p(),
		DISCONNECTED: em(),
		GAMEPAD_BUTTON_DOWN: tm(),
		GAMEPAD_BUTTON_UP: nm()
	};
})), im = /* @__PURE__ */ e(((e, t) => {
	var n = c(), r = rm();
	t.exports = new n({
		initialize: function(e, t) {
			this.pad = e, this.events = e.manager, this.index = t, this.value = 0, this.threshold = 1, this.pressed = !1;
		},
		update: function(e) {
			this.value = e;
			var t = this.pad, n = this.index;
			e >= this.threshold ? this.pressed || (this.pressed = !0, this.events.emit(r.BUTTON_DOWN, t, this, e), this.pad.emit(r.GAMEPAD_BUTTON_DOWN, n, e, this)) : this.pressed && (this.pressed = !1, this.events.emit(r.BUTTON_UP, t, this, e), this.pad.emit(r.GAMEPAD_BUTTON_UP, n, e, this));
		},
		destroy: function() {
			this.pad = null, this.events = null;
		}
	});
})), am = /* @__PURE__ */ e(((e, t) => {
	var n = Xp(), r = im(), i = c(), a = D(), o = K();
	t.exports = new i({
		Extends: a,
		initialize: function(e, t) {
			a.call(this), this.manager = e, this.pad = t, this.id = t.id, this.index = t.index;
			for (var i = [], s = 0; s < t.buttons.length; s++) i.push(new r(this, s));
			this.buttons = i;
			var c = [];
			for (s = 0; s < t.axes.length; s++) c.push(new n(this, s));
			this.axes = c, this.vibration = t.vibrationActuator;
			var l = {
				value: 0,
				pressed: !1
			};
			this._LCLeft = i[14] ? i[14] : l, this._LCRight = i[15] ? i[15] : l, this._LCTop = i[12] ? i[12] : l, this._LCBottom = i[13] ? i[13] : l, this._RCLeft = i[2] ? i[2] : l, this._RCRight = i[1] ? i[1] : l, this._RCTop = i[3] ? i[3] : l, this._RCBottom = i[0] ? i[0] : l, this._FBLeftTop = i[4] ? i[4] : l, this._FBLeftBottom = i[6] ? i[6] : l, this._FBRightTop = i[5] ? i[5] : l, this._FBRightBottom = i[7] ? i[7] : l;
			var u = { value: 0 };
			this._HAxisLeft = c[0] ? c[0] : u, this._VAxisLeft = c[1] ? c[1] : u, this._HAxisRight = c[2] ? c[2] : u, this._VAxisRight = c[3] ? c[3] : u, this.leftStick = new o(), this.rightStick = new o(), this._created = performance.now();
		},
		getAxisTotal: function() {
			return this.axes.length;
		},
		getAxisValue: function(e) {
			return this.axes[e].getValue();
		},
		setAxisThreshold: function(e) {
			for (var t = 0; t < this.axes.length; t++) this.axes[t].threshold = e;
		},
		getButtonTotal: function() {
			return this.buttons.length;
		},
		getButtonValue: function(e) {
			return this.buttons[e].value;
		},
		isButtonDown: function(e) {
			return this.buttons[e].pressed;
		},
		update: function(e) {
			if (!(e.timestamp < this._created)) {
				var t, n = this.buttons, r = e.buttons, i = n.length;
				for (t = 0; t < i; t++) n[t].update(r[t].value);
				var a = this.axes, o = e.axes;
				for (i = a.length, t = 0; t < i; t++) a[t].update(o[t]);
				i >= 2 && (this.leftStick.set(a[0].getValue(), a[1].getValue()), i >= 4 && this.rightStick.set(a[2].getValue(), a[3].getValue()));
			}
		},
		destroy: function() {
			this.removeAllListeners(), this.manager = null, this.pad = null;
			for (var e = 0; e < this.buttons.length; e++) this.buttons[e].destroy();
			for (e = 0; e < this.axes.length; e++) this.axes[e].destroy();
			this.buttons = [], this.axes = [];
		},
		connected: { get: function() {
			return this.pad.connected;
		} },
		timestamp: { get: function() {
			return this.pad.timestamp;
		} },
		left: { get: function() {
			return this._LCLeft.pressed;
		} },
		right: { get: function() {
			return this._LCRight.pressed;
		} },
		up: { get: function() {
			return this._LCTop.pressed;
		} },
		down: { get: function() {
			return this._LCBottom.pressed;
		} },
		A: { get: function() {
			return this._RCBottom.pressed;
		} },
		Y: { get: function() {
			return this._RCTop.pressed;
		} },
		X: { get: function() {
			return this._RCLeft.pressed;
		} },
		B: { get: function() {
			return this._RCRight.pressed;
		} },
		L1: { get: function() {
			return this._FBLeftTop.value;
		} },
		L2: { get: function() {
			return this._FBLeftBottom.value;
		} },
		R1: { get: function() {
			return this._FBRightTop.value;
		} },
		R2: { get: function() {
			return this._FBRightBottom.value;
		} }
	});
})), om = /* @__PURE__ */ e(((e, t) => {
	var n = C(), r = {}, i = {};
	i.register = function(e, t, n, i, a) {
		r[e] = {
			plugin: t,
			mapping: n,
			settingsKey: i,
			configKey: a
		};
	}, i.getPlugin = function(e) {
		return r[e];
	}, i.install = function(e) {
		var t = e.scene.sys, i = t.settings.input, a = t.game.config;
		for (var o in r) {
			var s = r[o].plugin, c = r[o].mapping, l = r[o].settingsKey, u = r[o].configKey;
			n(i, l, a[u]) && (e[c] = new s(e));
		}
	}, i.remove = function(e) {
		r.hasOwnProperty(e) && delete r[e];
	}, t.exports = i;
})), sm = /* @__PURE__ */ e(((e, t) => {
	var n = c(), r = D(), i = rm(), a = am(), o = C(), s = om(), l = Ll(), u = new n({
		Extends: r,
		initialize: function(e) {
			r.call(this), this.scene = e.scene, this.settings = this.scene.sys.settings, this.sceneInputPlugin = e, this.enabled = !0, this.target, this.gamepads = [], this.queue = [], this.onGamepadHandler, this._pad1, this._pad2, this._pad3, this._pad4, e.pluginEvents.once(l.BOOT, this.boot, this), e.pluginEvents.on(l.START, this.start, this);
		},
		boot: function() {
			var e = this.scene.sys.game, t = this.settings.input, n = e.config;
			this.enabled = o(t, "gamepad", n.inputGamepad) && e.device.input.gamepads, this.target = o(t, "gamepad.target", n.inputGamepadEventTarget), this.sceneInputPlugin.pluginEvents.once(l.DESTROY, this.destroy, this);
		},
		start: function() {
			this.enabled && (this.startListeners(), this.refreshPads()), this.sceneInputPlugin.pluginEvents.once(l.SHUTDOWN, this.shutdown, this);
		},
		isActive: function() {
			return this.enabled && this.scene.sys.isActive();
		},
		startListeners: function() {
			var e = this, t = this.target, n = function(t) {
				!t.defaultPrevented && e.isActive() && (e.refreshPads(), e.queue.push(t));
			};
			this.onGamepadHandler = n, t.addEventListener("gamepadconnected", n, !1), t.addEventListener("gamepaddisconnected", n, !1), this.sceneInputPlugin.pluginEvents.on(l.UPDATE, this.update, this);
		},
		stopListeners: function() {
			this.target.removeEventListener("gamepadconnected", this.onGamepadHandler), this.target.removeEventListener("gamepaddisconnected", this.onGamepadHandler), this.sceneInputPlugin.pluginEvents.off(l.UPDATE, this.update);
			for (var e = 0; e < this.gamepads.length; e++) this.gamepads[e].removeAllListeners();
		},
		disconnectAll: function() {
			for (var e = 0; e < this.gamepads.length; e++) this.gamepads[e].pad.connected = !1;
		},
		refreshPads: function() {
			var e = navigator.getGamepads();
			if (!e) this.disconnectAll();
			else for (var t = this.gamepads, n = 0; n < e.length; n++) {
				var r = e[n];
				if (r) {
					var i = r.id, o = r.index, s = t[o];
					if (s) s.id === i ? s.update(r) : (s.destroy(), t[o] = new a(this, r));
					else {
						var c = new a(this, r);
						t[o] = c, this._pad1 ? this._pad2 ? this._pad3 ? this._pad4 ||= c : this._pad3 = c : this._pad2 = c : this._pad1 = c;
					}
				}
			}
		},
		getAll: function() {
			for (var e = [], t = this.gamepads, n = 0; n < t.length; n++) t[n] && e.push(t[n]);
			return e;
		},
		getPad: function(e) {
			for (var t = this.gamepads, n = 0; n < t.length; n++) if (t[n] && t[n].index === e) return t[n];
		},
		update: function() {
			if (this.enabled) {
				this.refreshPads();
				var e = this.queue.length;
				if (e !== 0) for (var t = this.queue.splice(0, e), n = 0; n < e; n++) {
					var r = t[n], a = this.getPad(r.gamepad.index);
					r.type === "gamepadconnected" ? this.emit(i.CONNECTED, a, r) : r.type === "gamepaddisconnected" && this.emit(i.DISCONNECTED, a, r);
				}
			}
		},
		shutdown: function() {
			this.stopListeners(), this.removeAllListeners();
		},
		destroy: function() {
			this.shutdown();
			for (var e = 0; e < this.gamepads.length; e++) this.gamepads[e] && this.gamepads[e].destroy();
			this.gamepads = [], this.scene = null, this.settings = null, this.sceneInputPlugin = null, this.target = null;
		},
		total: { get: function() {
			return this.gamepads.length;
		} },
		pad1: { get: function() {
			return this._pad1;
		} },
		pad2: { get: function() {
			return this._pad2;
		} },
		pad3: { get: function() {
			return this._pad3;
		} },
		pad4: { get: function() {
			return this._pad4;
		} }
	});
	s.register("GamepadPlugin", u, "gamepad", "gamepad", "inputGamepad"), t.exports = u;
})), cm = /* @__PURE__ */ e(((e, t) => {
	t.exports = {
		UP: 12,
		DOWN: 13,
		LEFT: 14,
		RIGHT: 15,
		SHARE: 8,
		OPTIONS: 9,
		PS: 16,
		TOUCHBAR: 17,
		X: 0,
		CIRCLE: 1,
		SQUARE: 2,
		TRIANGLE: 3,
		L1: 4,
		R1: 5,
		L2: 6,
		R2: 7,
		L3: 10,
		R3: 11,
		LEFT_STICK_H: 0,
		LEFT_STICK_V: 1,
		RIGHT_STICK_H: 2,
		RIGHT_STICK_V: 3
	};
})), lm = /* @__PURE__ */ e(((e, t) => {
	t.exports = {
		UP: 12,
		DOWN: 13,
		LEFT: 14,
		RIGHT: 15,
		SELECT: 8,
		START: 9,
		B: 0,
		A: 1,
		Y: 2,
		X: 3,
		LEFT_SHOULDER: 4,
		RIGHT_SHOULDER: 5
	};
})), um = /* @__PURE__ */ e(((e, t) => {
	t.exports = {
		UP: 12,
		DOWN: 13,
		LEFT: 14,
		RIGHT: 15,
		MENU: 16,
		A: 0,
		B: 1,
		X: 2,
		Y: 3,
		LB: 4,
		RB: 5,
		LT: 6,
		RT: 7,
		BACK: 8,
		START: 9,
		LS: 10,
		RS: 11,
		LEFT_STICK_H: 0,
		LEFT_STICK_V: 1,
		RIGHT_STICK_H: 2,
		RIGHT_STICK_V: 3
	};
})), dm = /* @__PURE__ */ e(((e, t) => {
	t.exports = {
		DUALSHOCK_4: cm(),
		SNES_USB: lm(),
		XBOX_360: um()
	};
})), fm = /* @__PURE__ */ e(((e, t) => {
	t.exports = {
		Axis: Xp(),
		Button: im(),
		Events: rm(),
		Gamepad: am(),
		GamepadPlugin: sm(),
		Configs: dm()
	};
})), pm = /* @__PURE__ */ e(((e, t) => {
	t.exports = function(e, t, n) {
		var r = e.x3 - e.x1, i = e.y3 - e.y1, a = e.x2 - e.x1, o = e.y2 - e.y1, s = t - e.x1, c = n - e.y1, l = r * r + i * i, u = r * a + i * o, d = r * s + i * c, f = a * a + o * o, p = a * s + o * c, m = l * f - u * u, h = m === 0 ? 0 : 1 / m, g = (f * d - u * p) * h, _ = (l * p - u * d) * h;
		return g >= 0 && _ >= 0 && g + _ < 1;
	};
})), mm = /* @__PURE__ */ e(((e, t) => {
	var n = G(), r = Jt();
	t.exports = function(e, t, i) {
		i === void 0 && (i = new n());
		var a = e.getLineA(), o = e.getLineB(), s = e.getLineC();
		if (t <= 0 || t >= 1) return i.x = a.x1, i.y = a.y1, i;
		var c = r(a), l = r(o), u = r(s), d = (c + l + u) * t, f = 0;
		return d < c ? (f = d / c, i.x = a.x1 + (a.x2 - a.x1) * f, i.y = a.y1 + (a.y2 - a.y1) * f) : d > c + l ? (d -= c + l, f = d / u, i.x = s.x1 + (s.x2 - s.x1) * f, i.y = s.y1 + (s.y2 - s.y1) * f) : (d -= c, f = d / l, i.x = o.x1 + (o.x2 - o.x1) * f, i.y = o.y1 + (o.y2 - o.y1) * f), i;
	};
})), hm = /* @__PURE__ */ e(((e, t) => {
	var n = Jt(), r = G();
	t.exports = function(e, t, i, a) {
		a === void 0 && (a = []);
		var o = e.getLineA(), s = e.getLineB(), c = e.getLineC(), l = n(o), u = n(s), d = n(c), f = l + u + d;
		!t && i > 0 && (t = f / i);
		for (var p = 0; p < t; p++) {
			var m = p / t * f, h = 0, g = new r();
			m < l ? (h = m / l, g.x = o.x1 + (o.x2 - o.x1) * h, g.y = o.y1 + (o.y2 - o.y1) * h) : m > l + u ? (m -= l + u, h = m / d, g.x = c.x1 + (c.x2 - c.x1) * h, g.y = c.y1 + (c.y2 - c.y1) * h) : (m -= l, h = m / u, g.x = s.x1 + (s.x2 - s.x1) * h, g.y = s.y1 + (s.y2 - s.y1) * h), a.push(g);
		}
		return a;
	};
})), gm = /* @__PURE__ */ e(((e, t) => {
	var n = G();
	t.exports = function(e, t) {
		t === void 0 && (t = new n());
		var r = e.x2 - e.x1, i = e.y2 - e.y1, a = e.x3 - e.x1, o = e.y3 - e.y1, s = Math.random(), c = Math.random();
		return s + c >= 1 && (s = 1 - s, c = 1 - c), t.x = e.x1 + (r * s + a * c), t.y = e.y1 + (i * s + o * c), t;
	};
})), _m = /* @__PURE__ */ e(((e, t) => {
	var n = c(), r = pm(), i = mm(), a = hm(), o = Wt(), s = Qt(), l = gm();
	t.exports = new n({
		initialize: function(e, t, n, r, i, a) {
			e === void 0 && (e = 0), t === void 0 && (t = 0), n === void 0 && (n = 0), r === void 0 && (r = 0), i === void 0 && (i = 0), a === void 0 && (a = 0), this.type = o.TRIANGLE, this.x1 = e, this.y1 = t, this.x2 = n, this.y2 = r, this.x3 = i, this.y3 = a;
		},
		contains: function(e, t) {
			return r(this, e, t);
		},
		getPoint: function(e, t) {
			return i(this, e, t);
		},
		getPoints: function(e, t, n) {
			return a(this, e, t, n);
		},
		getRandomPoint: function(e) {
			return l(this, e);
		},
		setTo: function(e, t, n, r, i, a) {
			return e === void 0 && (e = 0), t === void 0 && (t = 0), n === void 0 && (n = 0), r === void 0 && (r = 0), i === void 0 && (i = 0), a === void 0 && (a = 0), this.x1 = e, this.y1 = t, this.x2 = n, this.y2 = r, this.x3 = i, this.y3 = a, this;
		},
		getLineA: function(e) {
			return e === void 0 && (e = new s()), e.setTo(this.x1, this.y1, this.x2, this.y2), e;
		},
		getLineB: function(e) {
			return e === void 0 && (e = new s()), e.setTo(this.x2, this.y2, this.x3, this.y3), e;
		},
		getLineC: function(e) {
			return e === void 0 && (e = new s()), e.setTo(this.x3, this.y3, this.x1, this.y1), e;
		},
		left: {
			get: function() {
				return Math.min(this.x1, this.x2, this.x3);
			},
			set: function(e) {
				var t = 0;
				t = this.x1 <= this.x2 && this.x1 <= this.x3 ? this.x1 - e : this.x2 <= this.x1 && this.x2 <= this.x3 ? this.x2 - e : this.x3 - e, this.x1 -= t, this.x2 -= t, this.x3 -= t;
			}
		},
		right: {
			get: function() {
				return Math.max(this.x1, this.x2, this.x3);
			},
			set: function(e) {
				var t = 0;
				t = this.x1 >= this.x2 && this.x1 >= this.x3 ? this.x1 - e : this.x2 >= this.x1 && this.x2 >= this.x3 ? this.x2 - e : this.x3 - e, this.x1 -= t, this.x2 -= t, this.x3 -= t;
			}
		},
		top: {
			get: function() {
				return Math.min(this.y1, this.y2, this.y3);
			},
			set: function(e) {
				var t = 0;
				t = this.y1 <= this.y2 && this.y1 <= this.y3 ? this.y1 - e : this.y2 <= this.y1 && this.y2 <= this.y3 ? this.y2 - e : this.y3 - e, this.y1 -= t, this.y2 -= t, this.y3 -= t;
			}
		},
		bottom: {
			get: function() {
				return Math.max(this.y1, this.y2, this.y3);
			},
			set: function(e) {
				var t = 0;
				t = this.y1 >= this.y2 && this.y1 >= this.y3 ? this.y1 - e : this.y2 >= this.y1 && this.y2 >= this.y3 ? this.y2 - e : this.y3 - e, this.y1 -= t, this.y2 -= t, this.y3 -= t;
			}
		}
	});
})), vm = /* @__PURE__ */ e(((e, t) => {
	var n = ep(), r = Jf(), i = c(), o = Wc(), s = Yp(), l = Jp(), u = na(), d = rf(), f = Zd(), p = Ll(), m = D(), h = V(), g = Wt(), _ = om(), v = a(), y = q(), b = en(), x = Ht(), S = J(), C = _m(), w = pm(), T = new i({
		Extends: m,
		initialize: function(e) {
			m.call(this), this.scene = e, this.systems = e.sys, this.settings = e.sys.settings, this.manager = e.sys.game.input, this.pluginEvents = new m(), this.enabled = !0, this.displayList, this.cameras, _.install(this), this.mouse = this.manager.mouse, this.topOnly = !0, this.pollRate = -1, this._pollTimer = 0;
			var t = { cancelled: !1 };
			this._eventContainer = { stopPropagation: function() {
				t.cancelled = !0;
			} }, this._eventData = t, this.dragDistanceThreshold = 0, this.dragTimeThreshold = 0, this._temp = [], this._tempZones = [], this._list = [], this._pendingInsertion = [], this._pendingRemoval = [], this._draggable = [], this._drag = {
				0: [],
				1: [],
				2: [],
				3: [],
				4: [],
				5: [],
				6: [],
				7: [],
				8: [],
				9: [],
				10: []
			}, this._dragState = [], this._over = {
				0: [],
				1: [],
				2: [],
				3: [],
				4: [],
				5: [],
				6: [],
				7: [],
				8: [],
				9: [],
				10: []
			}, this._validTypes = [
				"onDown",
				"onUp",
				"onOver",
				"onOut",
				"onMove",
				"onDragStart",
				"onDrag",
				"onDragEnd",
				"onDragEnter",
				"onDragLeave",
				"onDragOver",
				"onDrop"
			], this._updatedThisFrame = !1, e.sys.events.once(S.BOOT, this.boot, this), e.sys.events.on(S.START, this.start, this);
		},
		boot: function() {
			this.cameras = this.systems.cameras, this.displayList = this.systems.displayList, this.systems.events.once(S.DESTROY, this.destroy, this), this.pluginEvents.emit(p.BOOT);
		},
		start: function() {
			var e = this.systems.events;
			e.on(S.TRANSITION_START, this.transitionIn, this), e.on(S.TRANSITION_OUT, this.transitionOut, this), e.on(S.TRANSITION_COMPLETE, this.transitionComplete, this), e.on(S.PRE_UPDATE, this.preUpdate, this), e.once(S.SHUTDOWN, this.shutdown, this), this.manager.events.on(p.GAME_OUT, this.onGameOut, this), this.manager.events.on(p.GAME_OVER, this.onGameOver, this), this.enabled = !0, this._dragState = [
				0,
				0,
				0,
				0,
				0,
				0,
				0,
				0,
				0,
				0
			], this.pluginEvents.emit(p.START);
		},
		onGameOver: function(e) {
			this.isActive() && this.emit(p.GAME_OVER, e.timeStamp, e);
		},
		onGameOut: function(e) {
			this.isActive() && this.emit(p.GAME_OUT, e.timeStamp, e);
		},
		preUpdate: function() {
			this.pluginEvents.emit(p.PRE_UPDATE);
			var e = this._pendingRemoval, t = this._pendingInsertion, n = e.length, r = t.length;
			if (n !== 0 || r !== 0) {
				for (var i = this._list, a = 0; a < n; a++) {
					var o = e[a], s = i.indexOf(o);
					s > -1 && (i.splice(s, 1), this.clear(o, !0));
				}
				this._pendingRemoval.length = 0, this._list = i.concat(t.splice(0));
			}
		},
		isActive: function() {
			return this.manager && this.manager.enabled && this.enabled && this.scene.sys.canInput();
		},
		setCursor: function(e) {
			this.manager && this.manager.setCursor(e);
		},
		resetCursor: function() {
			this.manager && this.manager.resetCursor(null, !0);
		},
		updatePoll: function(e, t) {
			if (!this.isActive()) return !1;
			if (this.pluginEvents.emit(p.UPDATE, e, t), this._updatedThisFrame) return this._updatedThisFrame = !1, !1;
			var n, r = this.manager.pointers;
			for (n = 0; n < r.length; n++) r[n].updateMotion();
			if (this._list.length === 0) return !1;
			var i = this.pollRate;
			if (i === -1) return !1;
			if (i > 0) {
				if (this._pollTimer -= t, this._pollTimer < 0) this._pollTimer = this.pollRate;
				else return !1;
			}
			var a = !1;
			for (n = 0; n < r.length; n++) {
				var o = 0, s = r[n];
				this._tempZones = [], this._temp = this.hitTestPointer(s), this.sortGameObjects(this._temp, s), this.sortDropZones(this._tempZones), this.topOnly && (this._temp.length && this._temp.splice(1), this._tempZones.length && this._tempZones.splice(1)), o += this.processOverOutEvents(s), this.getDragState(s) === 2 && this.processDragThresholdEvent(s, e), o > 0 && (a = !0);
			}
			return a;
		},
		update: function(e, t) {
			if (!this.isActive()) return !1;
			for (var n = !1, r = 0; r < t.length; r++) {
				var i = 0, a = t[r];
				switch (this._tempZones = [], this._temp = this.hitTestPointer(a), this.sortGameObjects(this._temp, a), this.sortDropZones(this._tempZones), this.topOnly && (this._temp.length && this._temp.splice(1), this._tempZones.length && this._tempZones.splice(1)), e) {
					case o.MOUSE_DOWN:
						i += this.processDragDownEvent(a), i += this.processDownEvents(a), i += this.processOverOutEvents(a);
						break;
					case o.MOUSE_UP:
						i += this.processDragUpEvent(a), i += this.processUpEvents(a), i += this.processOverOutEvents(a);
						break;
					case o.TOUCH_START:
						i += this.processDragDownEvent(a), i += this.processDownEvents(a), i += this.processOverEvents(a);
						break;
					case o.TOUCH_END:
					case o.TOUCH_CANCEL:
						i += this.processDragUpEvent(a), i += this.processUpEvents(a), i += this.processOutEvents(a);
						break;
					case o.MOUSE_MOVE:
					case o.TOUCH_MOVE:
						i += this.processDragMoveEvent(a), i += this.processMoveEvents(a), i += this.processOverOutEvents(a);
						break;
					case o.MOUSE_WHEEL: i += this.processWheelEvent(a);
				}
				i > 0 && (n = !0);
			}
			return this._updatedThisFrame = !0, n;
		},
		clear: function(e, t) {
			t === void 0 && (t = !1), this.disable(e);
			var n = e.input;
			n && (this.removeDebug(e), this.manager.resetCursor(n), n.gameObject = void 0, n.target = void 0, n.hitArea = void 0, n.hitAreaCallback = void 0, n.callbackContext = void 0, e.input = null), t || this.queueForRemoval(e);
			var r = this._draggable.indexOf(e);
			return r > -1 && this._draggable.splice(r, 1), e;
		},
		disable: function(e, t) {
			t === void 0 && (t = !1);
			var n = e.input;
			n && (n.enabled = !1, n.dragState = 0);
			for (var r = this._drag, i = this._over, a = this.manager, o = 0, s; o < a.pointers.length; o++) s = r[o].indexOf(e), s > -1 && r[o].splice(s, 1), s = i[o].indexOf(e), s > -1 && i[o].splice(s, 1);
			return t && this.resetCursor(), this;
		},
		enable: function(e, t, n, r) {
			return r === void 0 && (r = !1), e.input ? e.input.enabled = !0 : this.setHitArea(e, t, n), e.input && r && !e.input.dropZone && (e.input.dropZone = r), this;
		},
		hitTestPointer: function(e) {
			for (var t = this.cameras.getCamerasBelowPointer(e), n = 0; n < t.length; n++) {
				for (var r = t[n], i = this.manager.hitTest(e, this._list, r), a = 0; a < i.length; a++) {
					var o = i[a];
					o.input.dropZone && this._tempZones.push(o);
				}
				if (i.length > 0) return e.camera = r, i;
			}
			return e.camera = t[0], [];
		},
		processDownEvents: function(e) {
			var t = 0, n = this._temp, r = this._eventData, i = this._eventContainer;
			r.cancelled = !1;
			for (var a = 0; a < n.length; a++) {
				var o = n[a];
				if (o.input && o.input.enabled && (t++, o.emit(p.GAMEOBJECT_POINTER_DOWN, e, o.input.localX, o.input.localY, i), r.cancelled || !this.isActive() || o.input && o.input.enabled && (this.emit(p.GAMEOBJECT_DOWN, e, o, i), r.cancelled || !this.isActive()))) break;
			}
			return !r.cancelled && this.isActive() && (e.downElement === this.manager.game.canvas ? this.emit(p.POINTER_DOWN, e, n) : this.emit(p.POINTER_DOWN_OUTSIDE, e)), t;
		},
		getDragState: function(e) {
			return this._dragState[e.id];
		},
		setDragState: function(e, t) {
			this._dragState[e.id] = t;
		},
		processDragThresholdEvent: function(e, t) {
			var n = !1, r = this.dragTimeThreshold, i = this.dragDistanceThreshold;
			if ((i > 0 && u(e.x, e.y, e.downX, e.downY) >= i || r > 0 && t >= e.downTime + r) && (n = !0), n) return this.setDragState(e, 3), this.processDragStartList(e);
		},
		processDragStartList: function(e) {
			if (this.getDragState(e) !== 3) return 0;
			var t = this._drag[e.id];
			t.length > 1 && (t = t.slice(0));
			for (var n = 0; n < t.length; n++) {
				var r = t[n], i = r.input;
				i.dragState = 2, i.dragStartX = r.x, i.dragStartY = r.y, i.dragStartXGlobal = e.worldX, i.dragStartYGlobal = e.worldY, i.dragStartCamera = e.camera, i.dragX = i.dragStartXGlobal - i.dragStartX, i.dragY = i.dragStartYGlobal - i.dragStartY, r.emit(p.GAMEOBJECT_DRAG_START, e, i.dragX, i.dragY), this.emit(p.DRAG_START, e, r);
			}
			return this.setDragState(e, 4), t.length;
		},
		processDragDownEvent: function(e) {
			var t = this._temp;
			if (this._draggable.length === 0 || t.length === 0 || !e.primaryDown || this.getDragState(e) !== 0) return 0;
			this.setDragState(e, 1);
			for (var n = [], r = 0; r < t.length; r++) {
				var i = t[r];
				i.input.draggable && i.input.dragState === 0 && n.push(i);
			}
			return n.length === 0 ? (this.setDragState(e, 0), 0) : (n.length > 1 && (this.sortGameObjects(n, e), this.topOnly && n.splice(1)), this._drag[e.id] = n, this.dragDistanceThreshold === 0 && this.dragTimeThreshold === 0 ? (this.setDragState(e, 3), this.processDragStartList(e)) : (this.setDragState(e, 2), 0));
		},
		processDragMoveEvent: function(e) {
			if (this.getDragState(e) === 2 && this.processDragThresholdEvent(e, this.manager.game.loop.now), this.getDragState(e) !== 4) return 0;
			var t = this._tempZones, n = this._drag[e.id];
			n.length > 1 && (n = n.slice(0));
			for (var r = 0; r < n.length; r++) {
				var i = n[r], a = i.input, o = a.target;
				if (o) {
					var s = t.indexOf(o);
					s === 0 ? (i.emit(p.GAMEOBJECT_DRAG_OVER, e, o), this.emit(p.DRAG_OVER, e, i, o)) : s > 0 ? (i.emit(p.GAMEOBJECT_DRAG_LEAVE, e, o), this.emit(p.DRAG_LEAVE, e, i, o), a.target = t[0], o = a.target, i.emit(p.GAMEOBJECT_DRAG_ENTER, e, o), this.emit(p.DRAG_ENTER, e, i, o)) : (i.emit(p.GAMEOBJECT_DRAG_LEAVE, e, o), this.emit(p.DRAG_LEAVE, e, i, o), t[0] ? (a.target = t[0], o = a.target, i.emit(p.GAMEOBJECT_DRAG_ENTER, e, o), this.emit(p.DRAG_ENTER, e, i, o)) : a.target = null);
				} else !o && t[0] && (a.target = t[0], o = a.target, i.emit(p.GAMEOBJECT_DRAG_ENTER, e, o), this.emit(p.DRAG_ENTER, e, i, o));
				var c, l, u = e.positionToCamera(a.dragStartCamera);
				if (!i.parentContainer) c = u.x - a.dragX, l = u.y - a.dragY;
				else {
					var d = u.x - a.dragStartXGlobal, f = u.y - a.dragStartYGlobal, m = i.getParentRotation(), h = d * Math.cos(m) + f * Math.sin(m), g = f * Math.cos(m) - d * Math.sin(m);
					h *= 1 / i.parentContainer.scaleX, g *= 1 / i.parentContainer.scaleY, c = h + a.dragStartX, l = g + a.dragStartY;
				}
				i.emit(p.GAMEOBJECT_DRAG, e, c, l), this.emit(p.DRAG, e, i, c, l);
			}
			return n.length;
		},
		processDragUpEvent: function(e) {
			var t = this._drag[e.id];
			t.length > 1 && (t = t.slice(0));
			for (var n = 0; n < t.length; n++) {
				var r = t[n], i = r.input;
				if (i && i.dragState === 2) {
					i.dragState = 0, i.dragX = i.localX - r.displayOriginX, i.dragY = i.localY - r.displayOriginY, i.dragStartCamera = null;
					var a = !1, o = i.target;
					o && (r.emit(p.GAMEOBJECT_DROP, e, o), this.emit(p.DROP, e, r, o), i.target = null, a = !0), r.input && r.input.enabled && (r.emit(p.GAMEOBJECT_DRAG_END, e, i.dragX, i.dragY, a), this.emit(p.DRAG_END, e, r, a));
				}
			}
			return this.setDragState(e, 0), t.splice(0), 0;
		},
		processMoveEvents: function(e) {
			var t = 0, n = this._temp, r = this._eventData, i = this._eventContainer;
			r.cancelled = !1;
			for (var a = 0; a < n.length; a++) {
				var o = n[a];
				if (o.input && o.input.enabled && (t++, o.emit(p.GAMEOBJECT_POINTER_MOVE, e, o.input.localX, o.input.localY, i), r.cancelled || !this.isActive() || o.input && o.input.enabled && (this.emit(p.GAMEOBJECT_MOVE, e, o, i), r.cancelled || !this.isActive() || this.topOnly))) break;
			}
			return !r.cancelled && this.isActive() && this.emit(p.POINTER_MOVE, e, n), t;
		},
		processWheelEvent: function(e) {
			var t = 0, n = this._temp, r = this._eventData, i = this._eventContainer;
			r.cancelled = !1;
			for (var a = e.deltaX, o = e.deltaY, s = e.deltaZ, c = 0; c < n.length; c++) {
				var l = n[c];
				if (l.input && l.input.enabled && (t++, l.emit(p.GAMEOBJECT_POINTER_WHEEL, e, a, o, s, i), r.cancelled || !this.isActive() || l.input && l.input.enabled && (this.emit(p.GAMEOBJECT_WHEEL, e, l, a, o, s, i), r.cancelled || !this.isActive()))) break;
			}
			return !r.cancelled && this.isActive() && this.emit(p.POINTER_WHEEL, e, n, a, o, s), t;
		},
		processOverEvents: function(e) {
			var t = this._temp, n = 0, r = t.length, i = [];
			if (r > 0) {
				var a = this.manager, o = this._eventData, s = this._eventContainer;
				o.cancelled = !1;
				for (var c = 0; c < r; c++) {
					var l = t[c];
					if (l.input && l.input.enabled && (i.push(l), a.setCursor(l.input), l.emit(p.GAMEOBJECT_POINTER_OVER, e, l.input.localX, l.input.localY, s), n++, o.cancelled || !this.isActive() || l.input && l.input.enabled && (this.emit(p.GAMEOBJECT_OVER, e, l, s), o.cancelled || !this.isActive()))) break;
				}
				!o.cancelled && this.isActive() && this.emit(p.POINTER_OVER, e, i);
			}
			return this._over[e.id] = i, n;
		},
		processOutEvents: function(e) {
			var t = this._over[e.id], n = 0, r = t.length;
			if (r > 0) {
				var i = this.manager, a = this._eventData, o = this._eventContainer;
				a.cancelled = !1, this.sortGameObjects(t, e);
				for (var s = 0; s < r; s++) {
					var c = t[s];
					if (c = t[s], c.input && c.input.enabled && (i.resetCursor(c.input), c.emit(p.GAMEOBJECT_POINTER_OUT, e, o), n++, a.cancelled || !this.isActive() || c.input && c.input.enabled && (this.emit(p.GAMEOBJECT_OUT, e, c, o), a.cancelled || !this.isActive()))) break;
				}
				!a.cancelled && this.isActive() && this.emit(p.POINTER_OUT, e, t), this._over[e.id] = [];
			}
			return n;
		},
		processOverOutEvents: function(e) {
			var t = this._temp, n, r, i = [], a = [], o = [], s = this._over[e.id], c = this._drag[e.id], l = this.manager;
			for (n = 0; n < s.length; n++) r = s[n], t.indexOf(r) === -1 && c.indexOf(r) === -1 ? i.push(r) : o.push(r);
			for (n = 0; n < t.length; n++) r = t[n], s.indexOf(r) === -1 && a.push(r);
			var u = i.length, d = 0, f = this._eventData, m = this._eventContainer;
			if (f.cancelled = !1, u > 0) {
				for (this.sortGameObjects(i, e), n = 0; n < u && (r = i[n], !(r.input && r.input.enabled && (l.resetCursor(r.input), r.emit(p.GAMEOBJECT_POINTER_OUT, e, m), d++, f.cancelled || !this.isActive() || r.input && r.input.enabled && (this.emit(p.GAMEOBJECT_OUT, e, r, m), f.cancelled || !this.isActive())))); n++);
				(!f.cancelled || this.isActive()) && this.emit(p.POINTER_OUT, e, i);
			}
			if (u = a.length, f.cancelled = !1, u > 0) {
				for (this.sortGameObjects(a, e), n = 0; n < u && (r = a[n], !(r.input && r.input.enabled && (l.setCursor(r.input), r.emit(p.GAMEOBJECT_POINTER_OVER, e, r.input.localX, r.input.localY, m), d++, f.cancelled || !this.isActive() || r.input && r.input.enabled && (this.emit(p.GAMEOBJECT_OVER, e, r, m), f.cancelled || !this.isActive())))); n++);
				!f.cancelled && this.isActive() && this.emit(p.POINTER_OVER, e, a);
			}
			return s = o.concat(a), this._over[e.id] = this.sortGameObjects(s, e), d;
		},
		processUpEvents: function(e) {
			var t = this._temp, n = this._eventData, r = this._eventContainer;
			n.cancelled = !1;
			for (var i = 0; i < t.length; i++) {
				var a = t[i];
				if (a.input && a.input.enabled && (a.emit(p.GAMEOBJECT_POINTER_UP, e, a.input.localX, a.input.localY, r), n.cancelled || !this.isActive() || a.input && a.input.enabled && (this.emit(p.GAMEOBJECT_UP, e, a, r), n.cancelled || !this.isActive()))) break;
			}
			return !n.cancelled && this.isActive() && (e.upElement === this.manager.game.canvas ? this.emit(p.POINTER_UP, e, t) : this.emit(p.POINTER_UP_OUTSIDE, e)), t.length;
		},
		forceDownState: function(e, t) {
			this.forceState(e, t, p.GAMEOBJECT_POINTER_DOWN, p.GAMEOBJECT_DOWN, !1);
		},
		forceUpState: function(e, t) {
			this.forceState(e, t, p.GAMEOBJECT_POINTER_UP, p.GAMEOBJECT_UP, !1);
		},
		forceOverState: function(e, t) {
			this.forceState(e, t, p.GAMEOBJECT_POINTER_OVER, p.GAMEOBJECT_OVER, !0);
		},
		forceOutState: function(e, t) {
			this.forceState(e, t, p.GAMEOBJECT_POINTER_OUT, p.GAMEOBJECT_OUT, !1);
		},
		forceState: function(e, t, n, r, i) {
			var a = this._eventData, o = this._eventContainer;
			a.cancelled = !1, t.input && t.input.enabled && (t.emit(n, e, t.input.localX, t.input.localY, o), i && this.setCursor(t.input), !a.cancelled && this.isActive() && t.input && t.input.enabled && this.emit(r, e, t, o));
		},
		queueForInsertion: function(e) {
			return this._pendingInsertion.indexOf(e) === -1 && this._list.indexOf(e) === -1 && this._pendingInsertion.push(e), this;
		},
		queueForRemoval: function(e) {
			return this._pendingRemoval.push(e), this;
		},
		setDraggable: function(e, t) {
			t === void 0 && (t = !0), Array.isArray(e) || (e = [e]);
			for (var n = 0; n < e.length; n++) {
				var r = e[n];
				r.input.draggable = t;
				var i = this._draggable.indexOf(r);
				t && i === -1 ? this._draggable.push(r) : !t && i > -1 && this._draggable.splice(i, 1);
			}
			return this;
		},
		makePixelPerfect: function(e) {
			e === void 0 && (e = 1);
			var t = this.systems.textures;
			return l(t, e);
		},
		setHitArea: function(e, t, n) {
			if (t === void 0) return this.setHitAreaFromTexture(e);
			Array.isArray(e) || (e = [e]);
			var r = !1, i = !1, a = !1, o = !1, c = !1, l = !0;
			if (v(t) && Object.keys(t).length) {
				var u = t;
				if (!e.some(function(e) {
					return e.hasOwnProperty("faces");
				})) {
					t = h(u, "hitArea", null), n = h(u, "hitAreaCallback", null), c = h(u, "pixelPerfect", !1);
					var d = h(u, "alphaTolerance", 1);
					c && (t = {}, n = this.makePixelPerfect(d));
				}
				r = h(u, "draggable", !1), i = h(u, "dropZone", !1), a = h(u, "cursor", !1), o = h(u, "useHandCursor", !1), t && n || (this.setHitAreaFromTexture(e), l = !1);
			} else typeof t == "function" && !n && (n = t, t = {});
			for (var f = 0; f < e.length; f++) {
				var p = e[f];
				if (c && p.type === "Container") console.warn("Cannot pixelPerfect test a Container. Use a custom callback.");
				else {
					var m = p.input ? p.input : s(p, t, n);
					m.customHitArea = l, m.dropZone = i, m.cursor = o ? "pointer" : a, p.input = m, r && this.setDraggable(p), this.queueForInsertion(p);
				}
			}
			return this;
		},
		setHitAreaCircle: function(e, t, i, a, o) {
			o === void 0 && (o = r);
			var s = new n(t, i, a);
			return this.setHitArea(e, s, o);
		},
		setHitAreaEllipse: function(e, t, n, r, i, a) {
			a === void 0 && (a = f);
			var o = new d(t, n, r, i);
			return this.setHitArea(e, o, a);
		},
		setHitAreaFromTexture: function(e, t) {
			t === void 0 && (t = x), Array.isArray(e) || (e = [e]);
			for (var n = 0; n < e.length; n++) {
				var r = e[n], i = r.frame, a = 0, o = 0;
				r.width ? (a = r.width, o = r.height) : i && (a = i.realWidth, o = i.realHeight), r.type === "Container" && (a === 0 || o === 0) ? console.warn("Container.setInteractive must specify a Shape or call setSize() first") : a !== 0 && o !== 0 && (r.input = s(r, new b(0, 0, a, o), t), this.queueForInsertion(r));
			}
			return this;
		},
		setHitAreaRectangle: function(e, t, n, r, i, a) {
			a === void 0 && (a = x);
			var o = new b(t, n, r, i);
			return this.setHitArea(e, o, a);
		},
		setHitAreaTriangle: function(e, t, n, r, i, a, o, s) {
			s === void 0 && (s = w);
			var c = new C(t, n, r, i, a, o);
			return this.setHitArea(e, c, s);
		},
		enableDebug: function(e, t) {
			t === void 0 && (t = 65280);
			var n = e.input;
			if (!n || !n.hitArea) return this;
			var r = n.hitArea, i = r.type, a = n.hitAreaDebug, o = this.systems.add, s = this.systems.updateList;
			a &&= (s.remove(a), a.destroy(), null);
			var c = 0, l = 0;
			switch (i) {
				case g.CIRCLE:
					a = o.arc(0, 0, r.radius), c = r.x - r.radius, l = r.y - r.radius;
					break;
				case g.ELLIPSE:
					a = o.ellipse(0, 0, r.width, r.height), c = r.x - r.width / 2, l = r.y - r.height / 2;
					break;
				case g.LINE:
					a = o.line(0, 0, r.x1, r.y1, r.x2, r.y2);
					break;
				case g.POLYGON:
					a = o.polygon(0, 0, r.points);
					break;
				case g.RECTANGLE:
					a = o.rectangle(0, 0, r.width, r.height), c = r.x, l = r.y;
					break;
				case g.TRIANGLE: a = o.triangle(0, 0, r.x1, r.y1, r.x2, r.y2, r.x3, r.y3);
			}
			return a && (a.isFilled = !1, a.strokeColor = t, a.preUpdate = function() {
				a.setVisible(e.visible), a.setStrokeStyle(1 / e.scale, a.strokeColor), a.setDisplayOrigin(e.displayOriginX, e.displayOriginY);
				var t = e.x, n = e.y, r = e.rotation, i = e.scaleX, o = e.scaleY;
				if (e.parentContainer) {
					var s = e.getWorldTransformMatrix();
					t = s.tx, n = s.ty, r = s.rotation, i = s.scaleX, o = s.scaleY;
				}
				a.setRotation(r), a.setScale(i, o), a.setPosition(t + c * i, n + l * o), a.setScrollFactor(e.scrollFactorX, e.scrollFactorY), a.setDepth(e.depth);
			}, s.add(a), n.hitAreaDebug = a), this;
		},
		removeDebug: function(e) {
			var t = e.input;
			return t && t.hitAreaDebug && (t.hitAreaDebug.destroy(), t.hitAreaDebug = null), this;
		},
		setPollAlways: function() {
			return this.setPollRate(0);
		},
		setPollOnMove: function() {
			return this.setPollRate(-1);
		},
		setPollRate: function(e) {
			return this.pollRate = e, this._pollTimer = 0, this;
		},
		setGlobalTopOnly: function(e) {
			return this.manager.globalTopOnly = e, this;
		},
		setTopOnly: function(e) {
			return this.topOnly = e, this;
		},
		sortGameObjects: function(e, t) {
			if (e.length < 2 || !t.camera) return e;
			var n = t.camera.renderList;
			return e.sort(function(e, t) {
				var r = Math.max(n.indexOf(e), 0);
				return Math.max(n.indexOf(t), 0) - r;
			});
		},
		sortDropZones: function(e) {
			return e.length < 2 ? e : (this.scene.sys.depthSort(), e.sort(this.sortDropZoneHandler.bind(this)));
		},
		sortDropZoneHandler: function(e, t) {
			if (!e.parentContainer && !t.parentContainer) return this.displayList.getIndex(t) - this.displayList.getIndex(e);
			if (e.parentContainer === t.parentContainer) return t.parentContainer.getIndex(t) - e.parentContainer.getIndex(e);
			if (e.parentContainer === t) return -1;
			if (t.parentContainer === e) return 1;
			for (var n = e.getIndexList(), r = t.getIndexList(), i = Math.min(n.length, r.length), a = 0; a < i; a++) {
				var o = n[a], s = r[a];
				if (o !== s) return s - o;
			}
			return r.length - n.length;
		},
		stopPropagation: function() {
			return this.manager._tempSkip = !0, this;
		},
		addPointer: function(e) {
			return this.manager.addPointer(e);
		},
		setDefaultCursor: function(e) {
			return this.manager.setDefaultCursor(e), this;
		},
		transitionIn: function() {
			this.enabled = this.settings.transitionAllowInput;
		},
		transitionComplete: function() {
			this.settings.transitionAllowInput || (this.enabled = !0);
		},
		transitionOut: function() {
			this.enabled = this.settings.transitionAllowInput;
		},
		shutdown: function() {
			this.pluginEvents.emit(p.SHUTDOWN), this._temp.length = 0, this._list.length = 0, this._draggable.length = 0, this._pendingRemoval.length = 0, this._pendingInsertion.length = 0, this._dragState.length = 0;
			for (var e = 0; e < 10; e++) this._drag[e] = [], this._over[e] = [];
			this.removeAllListeners();
			var t = this.manager;
			t.canvas.style.cursor = t.defaultCursor;
			var n = this.systems.events;
			n.off(S.TRANSITION_START, this.transitionIn, this), n.off(S.TRANSITION_OUT, this.transitionOut, this), n.off(S.TRANSITION_COMPLETE, this.transitionComplete, this), n.off(S.PRE_UPDATE, this.preUpdate, this), t.events.off(p.GAME_OUT, this.onGameOut, this), t.events.off(p.GAME_OVER, this.onGameOver, this), n.off(S.SHUTDOWN, this.shutdown, this);
		},
		resetPointers: function() {
			for (var e = this.manager.pointers, t = 0; t < e.length; t++) e[t].reset();
		},
		destroy: function() {
			this.shutdown(), this.pluginEvents.emit(p.DESTROY), this.pluginEvents.removeAllListeners(), this.scene.sys.events.off(S.START, this.start, this), this.scene = null, this.cameras = null, this.manager = null, this.events = null, this.mouse = null;
		},
		x: { get: function() {
			return this.manager.activePointer.x;
		} },
		y: { get: function() {
			return this.manager.activePointer.y;
		} },
		isOver: { get: function() {
			return this.manager.isOver;
		} },
		mousePointer: { get: function() {
			return this.manager.mousePointer;
		} },
		activePointer: { get: function() {
			return this.manager.activePointer;
		} },
		pointer1: { get: function() {
			return this.manager.pointers[1];
		} },
		pointer2: { get: function() {
			return this.manager.pointers[2];
		} },
		pointer3: { get: function() {
			return this.manager.pointers[3];
		} },
		pointer4: { get: function() {
			return this.manager.pointers[4];
		} },
		pointer5: { get: function() {
			return this.manager.pointers[5];
		} },
		pointer6: { get: function() {
			return this.manager.pointers[6];
		} },
		pointer7: { get: function() {
			return this.manager.pointers[7];
		} },
		pointer8: { get: function() {
			return this.manager.pointers[8];
		} },
		pointer9: { get: function() {
			return this.manager.pointers[9];
		} },
		pointer10: { get: function() {
			return this.manager.pointers[10];
		} }
	});
	y.register("InputPlugin", T, "input"), t.exports = T;
})), ym = /* @__PURE__ */ e(((e, t) => {
	t.exports = "keydown";
})), bm = /* @__PURE__ */ e(((e, t) => {
	t.exports = "keyup";
})), xm = /* @__PURE__ */ e(((e, t) => {
	t.exports = "keycombomatch";
})), Sm = /* @__PURE__ */ e(((e, t) => {
	t.exports = "down";
})), Cm = /* @__PURE__ */ e(((e, t) => {
	t.exports = "keydown-";
})), wm = /* @__PURE__ */ e(((e, t) => {
	t.exports = "keyup-";
})), Tm = /* @__PURE__ */ e(((e, t) => {
	t.exports = "up";
})), Em = /* @__PURE__ */ e(((e, t) => {
	t.exports = {
		ANY_KEY_DOWN: ym(),
		ANY_KEY_UP: bm(),
		COMBO_MATCH: xm(),
		DOWN: Sm(),
		KEY_DOWN: Cm(),
		KEY_UP: wm(),
		UP: Tm()
	};
})), Dm = /* @__PURE__ */ e(((e, t) => {
	var n = c(), r = D(), i = Em();
	t.exports = new n({
		Extends: r,
		initialize: function(e, t) {
			r.call(this), this.plugin = e, this.keyCode = t, this.originalEvent = void 0, this.enabled = !0, this.isDown = !1, this.isUp = !0, this.altKey = !1, this.ctrlKey = !1, this.shiftKey = !1, this.metaKey = !1, this.location = 0, this.timeDown = 0, this.duration = 0, this.timeUp = 0, this.emitOnRepeat = !1, this.repeats = 0, this._justDown = !1, this._justUp = !1, this._tick = -1;
		},
		setEmitOnRepeat: function(e) {
			return this.emitOnRepeat = e, this;
		},
		onDown: function(e) {
			this.originalEvent = e, this.enabled && (this.altKey = e.altKey, this.ctrlKey = e.ctrlKey, this.shiftKey = e.shiftKey, this.metaKey = e.metaKey, this.location = e.location, this.repeats++, this.isDown ? this.emitOnRepeat && this.emit(i.DOWN, this, e) : (this.isDown = !0, this.isUp = !1, this.timeDown = e.timeStamp, this.duration = 0, this._justDown = !0, this._justUp = !1, this.emit(i.DOWN, this, e)));
		},
		onUp: function(e) {
			this.originalEvent = e, this.enabled && (this.isDown = !1, this.isUp = !0, this.timeUp = e.timeStamp, this.duration = this.timeUp - this.timeDown, this.repeats = 0, this._justDown = !1, this._justUp = !0, this._tick = -1, this.emit(i.UP, this, e));
		},
		reset: function() {
			return this.isDown = !1, this.isUp = !0, this.altKey = !1, this.ctrlKey = !1, this.shiftKey = !1, this.metaKey = !1, this.timeDown = 0, this.duration = 0, this.timeUp = 0, this.repeats = 0, this._justDown = !1, this._justUp = !1, this._tick = -1, this;
		},
		getDuration: function() {
			return this.isDown ? this.plugin.game.loop.time - this.timeDown : 0;
		},
		destroy: function() {
			this.removeAllListeners(), this.originalEvent = null, this.plugin = null;
		}
	});
})), Om = /* @__PURE__ */ e(((e, t) => {
	t.exports = function(e, t) {
		return t.timeLastMatched = e.timeStamp, t.index++, t.index === t.size || (t.current = t.keyCodes[t.index], !1);
	};
})), km = /* @__PURE__ */ e(((e, t) => {
	var n = Om();
	t.exports = function(e, t) {
		if (t.matched) return !0;
		var r = !1, i = !1;
		if (e.keyCode === t.current) {
			if (t.index > 0 && t.maxKeyDelay > 0) {
				var a = t.timeLastMatched + t.maxKeyDelay;
				e.timeStamp <= a && (i = !0, r = n(e, t));
			} else i = !0, r = n(e, t);
		}
		return !i && t.resetOnWrongKey && (t.index = 0, t.current = t.keyCodes[0]), r && (t.timeLastMatched = e.timeStamp, t.matched = !0, t.timeMatched = e.timeStamp), r;
	};
})), Am = /* @__PURE__ */ e(((e, t) => {
	t.exports = function(e) {
		return e.current = e.keyCodes[0], e.index = 0, e.timeLastMatched = 0, e.matched = !1, e.timeMatched = 0, e;
	};
})), jm = /* @__PURE__ */ e(((e, t) => {
	var n = c(), r = Em(), i = V(), a = km(), o = Am();
	t.exports = new n({
		initialize: function(e, t, n) {
			if (n === void 0 && (n = {}), t.length < 2) return !1;
			this.manager = e, this.enabled = !0, this.keyCodes = [];
			for (var s = 0; s < t.length; s++) {
				var c = t[s];
				typeof c == "string" ? this.keyCodes.push(c.toUpperCase().charCodeAt(0)) : typeof c == "number" ? this.keyCodes.push(c) : c.hasOwnProperty("keyCode") && this.keyCodes.push(c.keyCode);
			}
			this.current = this.keyCodes[0], this.index = 0, this.size = this.keyCodes.length, this.timeLastMatched = 0, this.matched = !1, this.timeMatched = 0, this.resetOnWrongKey = i(n, "resetOnWrongKey", !0), this.maxKeyDelay = i(n, "maxKeyDelay", 0), this.resetOnMatch = i(n, "resetOnMatch", !1), this.deleteOnMatch = i(n, "deleteOnMatch", !1);
			var l = this, u = function(e) {
				!l.matched && l.enabled && a(e, l) && (l.manager.emit(r.COMBO_MATCH, l, e), l.resetOnMatch ? o(l) : l.deleteOnMatch && l.destroy());
			};
			this.onKeyDown = u, this.manager.on(r.ANY_KEY_DOWN, this.onKeyDown);
		},
		progress: { get: function() {
			return this.index / this.size;
		} },
		destroy: function() {
			this.enabled = !1, this.keyCodes = [], this.manager.off(r.ANY_KEY_DOWN, this.onKeyDown), this.manager = null;
		}
	});
})), Mm = /* @__PURE__ */ e(((e, t) => {
	var n = Rl(), r = {};
	for (var i in n) r[n[i]] = i;
	t.exports = r;
})), Nm = /* @__PURE__ */ e(((e, t) => {
	var n = c(), r = D(), i = Em(), a = B(), o = C(), s = Ll(), l = om(), u = Dm(), d = Rl(), f = jm(), p = Mm(), m = J(), h = Pa(), g = new n({
		Extends: r,
		initialize: function(e) {
			r.call(this), this.game = e.systems.game, this.scene = e.scene, this.settings = this.scene.sys.settings, this.sceneInputPlugin = e, this.manager = e.manager.keyboard, this.enabled = !0, this.keys = [], this.combos = [], this.prevCode = null, this.prevTime = 0, this.prevType = null, e.pluginEvents.once(s.BOOT, this.boot, this), e.pluginEvents.on(s.START, this.start, this);
		},
		boot: function() {
			var e = this.settings.input;
			this.enabled = o(e, "keyboard", !0);
			var t = o(e, "keyboard.capture", null);
			t && this.addCaptures(t), this.sceneInputPlugin.pluginEvents.once(s.DESTROY, this.destroy, this);
		},
		start: function() {
			this.sceneInputPlugin.manager.events.on(s.MANAGER_PROCESS, this.update, this), this.sceneInputPlugin.pluginEvents.once(s.SHUTDOWN, this.shutdown, this), this.game.events.on(a.BLUR, this.resetKeys, this), this.scene.sys.events.on(m.PAUSE, this.resetKeys, this), this.scene.sys.events.on(m.SLEEP, this.resetKeys, this);
		},
		isActive: function() {
			return this.enabled && this.scene.sys.canInput();
		},
		addCapture: function(e) {
			return this.manager.addCapture(e), this;
		},
		removeCapture: function(e) {
			return this.manager.removeCapture(e), this;
		},
		getCaptures: function() {
			return this.manager.captures;
		},
		enableGlobalCapture: function() {
			return this.manager.preventDefault = !0, this;
		},
		disableGlobalCapture: function() {
			return this.manager.preventDefault = !1, this;
		},
		clearCaptures: function() {
			return this.manager.clearCaptures(), this;
		},
		createCursorKeys: function() {
			return this.addKeys({
				up: d.UP,
				down: d.DOWN,
				left: d.LEFT,
				right: d.RIGHT,
				space: d.SPACE,
				shift: d.SHIFT
			});
		},
		addKeys: function(e, t, n) {
			t === void 0 && (t = !0), n === void 0 && (n = !1);
			var r = {};
			if (typeof e == "string") {
				e = e.split(",");
				for (var i = 0; i < e.length; i++) {
					var a = e[i].trim();
					a && (r[a] = this.addKey(a, t, n));
				}
			} else for (var o in e) r[o] = this.addKey(e[o], t, n);
			return r;
		},
		addKey: function(e, t, n) {
			t === void 0 && (t = !0), n === void 0 && (n = !1);
			var r = this.keys;
			if (e instanceof u) {
				var i = r.indexOf(e);
				return i > -1 ? r[i] = e : r[e.keyCode] = e, t && this.addCapture(e.keyCode), e.setEmitOnRepeat(n), e;
			}
			return typeof e == "string" && (e = d[e.toUpperCase()]), r[e] || (r[e] = new u(this, e), t && this.addCapture(e), r[e].setEmitOnRepeat(n)), r[e];
		},
		removeKey: function(e, t, n) {
			t === void 0 && (t = !1), n === void 0 && (n = !1);
			var r = this.keys, i;
			if (e instanceof u) {
				var a = r.indexOf(e);
				a > -1 && (i = this.keys[a], this.keys[a] = void 0);
			} else typeof e == "string" && (e = d[e.toUpperCase()]);
			return r[e] && (i = r[e], r[e] = void 0), i && (i.plugin = null, n && this.removeCapture(i.keyCode), t && i.destroy()), this;
		},
		removeAllKeys: function(e, t) {
			e === void 0 && (e = !1), t === void 0 && (t = !1);
			for (var n = this.keys, r = 0; r < n.length; r++) {
				var i = n[r];
				i && (n[r] = void 0, t && this.removeCapture(i.keyCode), e && i.destroy());
			}
			return this;
		},
		createCombo: function(e, t) {
			return new f(this, e, t);
		},
		checkDown: function(e, t) {
			if (t === void 0 && (t = 0), this.enabled && e.isDown) {
				var n = h(this.time - e.timeDown, t);
				if (n > e._tick) return e._tick = n, !0;
			}
			return !1;
		},
		update: function() {
			var e = this.manager.queue, t = e.length;
			if (this.isActive() && t !== 0) for (var n = this.keys, r = 0; r < t; r++) {
				var a = e[r], o = a.keyCode, s = n[o], c = !1;
				a.cancelled === void 0 && (a.cancelled = 0, a.stopImmediatePropagation = function() {
					a.cancelled = 1;
				}, a.stopPropagation = function() {
					a.cancelled = -1;
				}), a.cancelled !== -1 && (o !== this.prevCode || a.timeStamp !== this.prevTime || a.type !== this.prevType) && (this.prevCode = o, this.prevTime = a.timeStamp, this.prevType = a.type, a.type === "keydown" ? (s && (c = s.isDown, s.onDown(a)), a.cancelled || s && c || (p[o] && this.emit(i.KEY_DOWN + p[o], a), a.cancelled || this.emit(i.ANY_KEY_DOWN, a))) : (s && s.onUp(a), a.cancelled || (p[o] && this.emit(i.KEY_UP + p[o], a), a.cancelled || this.emit(i.ANY_KEY_UP, a))), a.cancelled === 1 && (a.cancelled = 0));
			}
		},
		resetKeys: function() {
			for (var e = this.keys, t = 0; t < e.length; t++) e[t] && e[t].reset();
			return this;
		},
		shutdown: function() {
			this.removeAllKeys(!0), this.removeAllListeners(), this.sceneInputPlugin.manager.events.off(s.MANAGER_PROCESS, this.update, this), this.game.events.off(a.BLUR, this.resetKeys), this.scene.sys.events.off(m.PAUSE, this.resetKeys, this), this.scene.sys.events.off(m.SLEEP, this.resetKeys, this), this.queue = [];
		},
		destroy: function() {
			this.shutdown();
			for (var e = this.keys, t = 0; t < e.length; t++) e[t] && e[t].destroy();
			this.keys = [], this.combos = [], this.queue = [], this.scene = null, this.settings = null, this.sceneInputPlugin = null, this.manager = null;
		},
		time: { get: function() {
			return this.sceneInputPlugin.manager.time;
		} }
	});
	l.register("KeyboardPlugin", g, "keyboard", "keyboard", "inputKeyboard"), t.exports = g;
})), Pm = /* @__PURE__ */ e(((e, t) => {
	t.exports = function(e) {
		return e._justDown ? (e._justDown = !1, !0) : !1;
	};
})), Fm = /* @__PURE__ */ e(((e, t) => {
	t.exports = function(e) {
		return e._justUp ? (e._justUp = !1, !0) : !1;
	};
})), Im = /* @__PURE__ */ e(((e, t) => {
	t.exports = function(e, t) {
		t === void 0 && (t = 50);
		var n = e.plugin.game.loop.time - e.timeDown;
		return e.isDown && n < t;
	};
})), Lm = /* @__PURE__ */ e(((e, t) => {
	t.exports = function(e, t) {
		t === void 0 && (t = 50);
		var n = e.plugin.game.loop.time - e.timeUp;
		return e.isUp && n < t;
	};
})), Rm = /* @__PURE__ */ e(((e, t) => {
	t.exports = {
		Events: Em(),
		KeyboardManager: zl(),
		KeyboardPlugin: Nm(),
		Key: Dm(),
		KeyCodes: Rl(),
		KeyCombo: jm(),
		AdvanceKeyCombo: Om(),
		ProcessKeyCombo: km(),
		ResetKeyCombo: Am(),
		JustDown: Pm(),
		JustUp: Fm(),
		DownDuration: Im(),
		UpDuration: Lm()
	};
})), zm = /* @__PURE__ */ e(((e, t) => {
	t.exports = { MouseManager: Bl() };
})), Bm = /* @__PURE__ */ e(((e, t) => {
	t.exports = { TouchManager: Hl() };
})), Vm = /* @__PURE__ */ e(((e, t) => {
	var n = Wc(), r = o(), i = {
		CreatePixelPerfectHandler: Jp(),
		CreateInteractiveObject: Yp(),
		Events: Ll(),
		Gamepad: fm(),
		InputManager: Ul(),
		InputPlugin: vm(),
		InputPluginCache: om(),
		Keyboard: Rm(),
		Mouse: zm(),
		Pointer: Vl(),
		Touch: Bm()
	};
	i = r(!1, i, n), t.exports = i;
})), Hm = /* @__PURE__ */ e(((e, t) => {
	t.exports = {
		LOADER_IDLE: 0,
		LOADER_LOADING: 1,
		LOADER_PROCESSING: 2,
		LOADER_COMPLETE: 3,
		LOADER_SHUTDOWN: 4,
		LOADER_DESTROYED: 5,
		FILE_PENDING: 10,
		FILE_LOADING: 11,
		FILE_LOADED: 12,
		FILE_FAILED: 13,
		FILE_PROCESSING: 14,
		FILE_ERRORED: 16,
		FILE_COMPLETE: 17,
		FILE_DESTROYED: 18,
		FILE_POPULATED: 19,
		FILE_PENDING_DESTROY: 20
	};
})), Um = /* @__PURE__ */ e(((e, t) => {
	t.exports = function(e, t) {
		return e.url ? e.url.match(/^(?:blob:|data:|capacitor:\/\/|http:\/\/|https:\/\/|\/\/)/) ? e.url : t + e.url : !1;
	};
})), Wm = /* @__PURE__ */ e(((e, t) => {
	t.exports = function(e, t, n, r, i, a) {
		return e === void 0 && (e = ""), t === void 0 && (t = !0), n === void 0 && (n = ""), r === void 0 && (r = ""), i === void 0 && (i = 0), a === void 0 && (a = !1), {
			responseType: e,
			async: t,
			user: n,
			password: r,
			timeout: i,
			headers: void 0,
			header: void 0,
			headerValue: void 0,
			requestedWith: !1,
			overrideMimeType: void 0,
			withCredentials: a
		};
	};
})), Gm = /* @__PURE__ */ e(((e, t) => {
	var n = o(), r = Wm();
	t.exports = function(e, t) {
		var i = e === void 0 ? r() : n({}, e);
		if (t) for (var a in t) t[a] !== void 0 && (i[a] = t[a]);
		return i;
	};
})), Km = /* @__PURE__ */ e(((e, t) => {
	var n = Gm();
	t.exports = function(e, t) {
		var r = n(t, e.xhrSettings);
		if (e.base64) {
			var i = e.url.split(";base64,").pop() || e.url.split(",").pop(), a = e.xhrSettings.responseType === "arraybuffer" ? { response: Uint8Array.from(atob(i), function(e) {
				return e.charCodeAt(0);
			}).buffer } : { responseText: atob(i) };
			e.onBase64Load(a);
		} else {
			var o = new XMLHttpRequest();
			if (o.open("GET", e.src, r.async, r.user, r.password), o.responseType = e.xhrSettings.responseType, o.timeout = r.timeout, r.headers) for (var s in r.headers) o.setRequestHeader(s, r.headers[s]);
			return r.header && r.headerValue && o.setRequestHeader(r.header, r.headerValue), r.requestedWith && o.setRequestHeader("X-Requested-With", r.requestedWith), r.overrideMimeType && o.overrideMimeType(r.overrideMimeType), r.withCredentials && (o.withCredentials = !0), o.onload = e.onLoad.bind(e, o), o.onerror = e.onError.bind(e, o), o.onprogress = e.onProgress.bind(e), o.ontimeout = e.onError.bind(e, o), o.send(), o;
		}
	};
})), qm = /* @__PURE__ */ e(((e, t) => {
	var n = c(), r = Hm(), i = au(), a = V(), o = Um(), s = Gm(), l = Km(), u = Wm(), d = new n({
		initialize: function(e, t) {
			if (this.loader = e, this.cache = a(t, "cache", !1), this.type = a(t, "type", !1), !this.type) throw Error("Invalid File type: " + this.type);
			this.key = a(t, "key", !1);
			var n = this.key;
			if (e.prefix && e.prefix !== "" && (this.key = e.prefix + n), !this.key) throw Error("Invalid File key: " + this.key);
			var i = a(t, "url");
			i === void 0 ? i = e.path + n + "." + a(t, "extension", "") : typeof i == "string" && !i.match(/^(?:blob:|data:|capacitor:\/\/|http:\/\/|https:\/\/|\/\/)/) && (i = e.path + i), this.url = i, this.src = "", this.xhrSettings = u(a(t, "responseType", void 0)), a(t, "xhrSettings", !1) && (this.xhrSettings = s(this.xhrSettings, a(t, "xhrSettings", {}))), this.xhrLoader = null, this.state = typeof this.url == "function" ? r.FILE_POPULATED : r.FILE_PENDING, this.bytesTotal = 0, this.bytesLoaded = -1, this.percentComplete = -1, this.crossOrigin = void 0, this.data = void 0, this.config = a(t, "config", {}), this.multiFile, this.linkFile, this.base64 = typeof i == "string" && i.indexOf("data:") === 0, this.retryAttempts = a(t, "maxRetries", e.maxRetries);
		},
		setLink: function(e) {
			this.linkFile = e, e.linkFile = this;
		},
		resetXHR: function() {
			this.xhrLoader && (this.xhrLoader.onload = void 0, this.xhrLoader.onerror = void 0, this.xhrLoader.onprogress = void 0);
		},
		load: function() {
			if (this.state === r.FILE_POPULATED) this.loader.nextFile(this, !0);
			else {
				if (this.state = r.FILE_LOADING, this.src = o(this, this.loader.baseURL), !this.src) throw Error("URL Error in File: " + this.key + " from: " + this.url);
				this.src.indexOf("data:") === 0 && (this.base64 = !0), this.xhrLoader = l(this, this.loader.xhr);
			}
		},
		onLoad: function(e, t) {
			var n = e.responseURL && this.loader.localSchemes.some(function(t) {
				return e.responseURL.indexOf(t) === 0;
			}) && t.target.status === 0, i = !(t.target && t.target.status !== 200) || n;
			e.readyState === 4 && e.status >= 400 && e.status <= 599 && (i = !1), this.state = r.FILE_LOADED, this.resetXHR(), this.loader.nextFile(this, i);
		},
		onBase64Load: function(e) {
			this.xhrLoader = e, this.state = r.FILE_LOADED, this.percentComplete = 1, this.loader.emit(i.FILE_PROGRESS, this, this.percentComplete), this.loader.nextFile(this, !0);
		},
		onError: function() {
			this.resetXHR(), this.retryAttempts > 0 ? (this.retryAttempts--, this.load()) : this.loader.nextFile(this, !1);
		},
		onProgress: function(e) {
			e.lengthComputable && (this.bytesLoaded = e.loaded, this.bytesTotal = e.total, this.percentComplete = Math.min(this.bytesLoaded / this.bytesTotal, 1), this.loader.emit(i.FILE_PROGRESS, this, this.percentComplete));
		},
		onProcess: function() {
			this.state = r.FILE_PROCESSING, this.onProcessComplete();
		},
		onProcessComplete: function() {
			this.state = r.FILE_COMPLETE, this.multiFile && this.multiFile.onFileComplete(this), this.loader.fileProcessComplete(this);
		},
		onProcessError: function() {
			console.error("Failed to process file: %s \"%s\"", this.type, this.key), this.state = r.FILE_ERRORED, this.multiFile && this.multiFile.onFileFailed(this), this.loader.fileProcessComplete(this);
		},
		hasCacheConflict: function() {
			return this.cache && this.cache.exists(this.key);
		},
		addToCache: function() {
			this.cache && this.data && this.cache.add(this.key, this.data);
		},
		pendingDestroy: function(e) {
			if (this.state !== r.FILE_PENDING_DESTROY) {
				e === void 0 && (e = this.data);
				var t = this.key, n = this.type;
				this.loader.emit(i.FILE_COMPLETE, t, n, e), this.loader.emit(i.FILE_KEY_COMPLETE + n + "-" + t, t, n, e), this.loader.flagForRemoval(this), this.state = r.FILE_PENDING_DESTROY;
			}
		},
		destroy: function() {
			this.loader = null, this.cache = null, this.xhrSettings = null, this.multiFile = null, this.linkFile = null, this.data = null;
		}
	});
	d.createObjectURL = function(e, t, n) {
		if (typeof URL == "function") e.src = URL.createObjectURL(t);
		else {
			var r = new FileReader();
			r.onload = function() {
				e.removeAttribute("crossOrigin"), e.src = "data:" + (t.type || n) + ";base64," + r.result.split(",")[1];
			}, r.onerror = e.onerror, r.readAsDataURL(t);
		}
	}, d.revokeObjectURL = function(e) {
		typeof URL == "function" && URL.revokeObjectURL(e.src);
	}, t.exports = d;
})), Jm = /* @__PURE__ */ e(((e, t) => {
	var n = c(), r = Hm(), i = qm(), o = $(), s = V(), l = C(), u = a(), d = new n({
		Extends: i,
		initialize: function(e, t, n, a, o) {
			var c = "json";
			if (u(t)) {
				var d = t;
				t = s(d, "key"), n = s(d, "url"), a = s(d, "xhrSettings"), c = s(d, "extension", c), o = s(d, "dataKey", o);
			}
			var f = {
				type: "json",
				cache: e.cacheManager.json,
				extension: c,
				responseType: "text",
				key: t,
				url: n,
				xhrSettings: a,
				config: o
			};
			i.call(this, e, f), u(n) && (this.data = o ? l(n, o) : n, this.state = r.FILE_POPULATED);
		},
		onProcess: function() {
			if (this.state !== r.FILE_POPULATED) {
				this.state = r.FILE_PROCESSING;
				try {
					var e = JSON.parse(this.xhrLoader.responseText);
				} catch (e) {
					throw this.onProcessError(), e;
				}
				var t = this.config;
				this.data = typeof t == "string" ? l(e, t, e) : e;
			}
			this.onProcessComplete();
		}
	});
	o.register("json", function(e, t, n, r) {
		if (Array.isArray(e)) for (var i = 0; i < e.length; i++) this.addFile(new d(this, e[i]));
		else this.addFile(new d(this, e, t, r, n));
		return this;
	}), t.exports = d;
})), Ym = /* @__PURE__ */ e(((e, t) => {
	var n = c(), r = $(), i = Jm(), a = au(), o = new n({
		Extends: i,
		initialize: function(e, t, n, r, a) {
			i.call(this, e, t, n, r, a), this.type = "animationJSON";
		},
		onProcess: function() {
			this.loader.once(a.POST_PROCESS, this.onLoadComplete, this), i.prototype.onProcess.call(this);
		},
		onLoadComplete: function() {
			this.loader.systems.anims.fromJSON(this.data);
		}
	});
	r.register("animation", function(e, t, n, r) {
		if (Array.isArray(e)) for (var i = 0; i < e.length; i++) this.addFile(new o(this, e[i]));
		else this.addFile(new o(this, e, t, r, n));
		return this;
	}), t.exports = o;
})), Xm = /* @__PURE__ */ e(((e, t) => {
	var n = c(), r = Hm(), i = qm(), o = $(), s = V(), l = a(), u = Um(), d = new n({
		Extends: i,
		initialize: function e(t, n, r, a, o) {
			var c = "png", u;
			if (l(n)) {
				var d = n;
				n = s(d, "key"), r = s(d, "url"), u = s(d, "normalMap"), a = s(d, "xhrSettings"), c = s(d, "extension", c), o = s(d, "frameConfig");
			}
			Array.isArray(r) && (u = r[1], r = r[0]);
			var f = {
				type: "image",
				cache: t.textureManager,
				extension: c,
				responseType: "blob",
				key: n,
				url: r,
				xhrSettings: a,
				config: o
			};
			if (i.call(this, t, f), u) {
				var p = new e(t, this.key, u, a, o);
				p.type = "normalMap", this.setLink(p), t.addFile(p);
			}
			this.useImageElementLoad = t.imageLoadType === "HTMLImageElement" || this.base64, this.useImageElementLoad && (this.load = this.loadImage, this.onProcess = this.onProcessImage);
		},
		onProcess: function() {
			this.state = r.FILE_PROCESSING, this.data = new Image(), this.data.crossOrigin = this.crossOrigin;
			var e = this;
			this.data.onload = function() {
				i.revokeObjectURL(e.data), e.onProcessComplete();
			}, this.data.onerror = function() {
				i.revokeObjectURL(e.data), e.onProcessError();
			}, i.createObjectURL(this.data, this.xhrLoader.response, "image/png");
		},
		onProcessImage: function() {
			var e = this.state;
			this.state = r.FILE_PROCESSING, e === r.FILE_LOADED ? this.onProcessComplete() : this.onProcessError();
		},
		loadImage: function() {
			this.state = r.FILE_LOADING, this.src = u(this, this.loader.baseURL), this.data = new Image(), this.data.crossOrigin = this.crossOrigin;
			var e = this;
			this.data.onload = function() {
				e.state = r.FILE_LOADED, e.loader.nextFile(e, !0);
			}, this.data.onerror = function() {
				e.loader.nextFile(e, !1);
			}, this.data.src = this.src;
		},
		addToCache: function() {
			var e = this.linkFile;
			e ? e.state >= r.FILE_COMPLETE && (e.type === "spritesheet" ? e.addToCache() : this.type === "normalMap" ? this.cache.addImage(this.key, e.data, this.data) : this.cache.addImage(this.key, this.data, e.data)) : this.cache.addImage(this.key, this.data);
		}
	});
	o.register("image", function(e, t, n) {
		if (Array.isArray(e)) for (var r = 0; r < e.length; r++) this.addFile(new d(this, e[r]));
		else this.addFile(new d(this, e, t, n));
		return this;
	}), t.exports = d;
})), Zm = /* @__PURE__ */ e(((e, t) => {
	var n = c(), r = Hm(), i = au();
	t.exports = new n({
		initialize: function(e, t, n, i) {
			var a = [];
			i.forEach(function(e) {
				e && a.push(e);
			}), this.loader = e, this.type = t, this.key = n;
			var o = this.key;
			e.prefix && e.prefix !== "" && (this.key = e.prefix + o), this.multiKeyIndex = e.multiKeyIndex++, this.files = a, this.state = r.FILE_PENDING, this.complete = !1, this.pending = a.length, this.failed = 0, this.config = {}, this.baseURL = e.baseURL, this.path = e.path, this.prefix = e.prefix;
			for (var s = 0; s < a.length; s++) a[s].multiFile = this;
		},
		isReadyToProcess: function() {
			return this.pending === 0 && this.failed === 0 && !this.complete;
		},
		addToMultiFile: function(e) {
			return this.files.push(e), e.multiFile = this, this.pending++, this.complete = !1, this;
		},
		onFileComplete: function(e) {
			this.files.indexOf(e) !== -1 && this.pending--;
		},
		onFileFailed: function(e) {
			this.files.indexOf(e) !== -1 && (this.failed++, console.error("File failed: %s \"%s\" (via %s \"%s\")", this.type, this.key, e.type, e.key));
		},
		pendingDestroy: function() {
			if (this.state !== r.FILE_PENDING_DESTROY) {
				var e = this.key, t = this.type;
				this.loader.emit(i.FILE_COMPLETE, e, t), this.loader.emit(i.FILE_KEY_COMPLETE + t + "-" + e, e, t), this.loader.flagForRemoval(this);
				for (var n = 0; n < this.files.length; n++) this.files[n].pendingDestroy();
				this.state = r.FILE_PENDING_DESTROY;
			}
		},
		destroy: function() {
			this.loader = null, this.files = null, this.config = null;
		}
	});
})), Qm = /* @__PURE__ */ e(((e, t) => {
	var n = c(), r = $(), i = V(), o = Xm(), s = a(), l = Jm(), u = Zm(), d = new n({
		Extends: u,
		initialize: function(e, t, n, r, a, c) {
			var d, f;
			if (s(t)) {
				var p = t;
				t = i(p, "key"), d = new o(e, {
					key: t,
					url: i(p, "textureURL"),
					extension: i(p, "textureExtension", "png"),
					normalMap: i(p, "normalMap"),
					xhrSettings: i(p, "textureXhrSettings")
				}), f = new l(e, {
					key: t,
					url: i(p, "atlasURL"),
					extension: i(p, "atlasExtension", "json"),
					xhrSettings: i(p, "atlasXhrSettings")
				});
			} else d = new o(e, t, n, a), f = new l(e, t, r, c);
			d.linkFile ? u.call(this, e, "atlasjson", t, [
				d,
				f,
				d.linkFile
			]) : u.call(this, e, "atlasjson", t, [d, f]);
		},
		addToCache: function() {
			if (this.isReadyToProcess()) {
				var e = this.files[0], t = this.files[1], n = this.files[2] ? this.files[2].data : null;
				this.loader.textureManager.addAtlas(e.key, e.data, t.data, n), this.complete = !0;
			}
		}
	});
	r.register("atlas", function(e, t, n, r, i) {
		var a;
		if (Array.isArray(e)) for (var o = 0; o < e.length; o++) a = new d(this, e[o]), this.addFile(a.files);
		else a = new d(this, e, t, n, r, i), this.addFile(a.files);
		return this;
	}), t.exports = d;
})), $m = /* @__PURE__ */ e(((e, t) => {
	var n = c(), r = au(), i = qm(), o = V(), s = Um(), l = a();
	t.exports = new n({
		Extends: i,
		initialize: function(e, t, n, r) {
			if (l(t)) {
				var a = t;
				t = o(a, "key"), r = o(a, "config", r);
			}
			var s = {
				type: "audio",
				cache: e.cacheManager.audio,
				extension: n.type,
				key: t,
				url: n.url,
				config: r
			};
			i.call(this, e, s), this.locked = "ontouchstart" in window, this.loaded = !1, this.filesLoaded = 0, this.filesTotal = 0;
		},
		onLoad: function() {
			this.loaded || (this.loaded = !0, this.loader.nextFile(this, !0));
		},
		onError: function() {
			for (var e = 0; e < this.data.length; e++) {
				var t = this.data[e];
				t.oncanplaythrough = null, t.onerror = null;
			}
			this.loader.nextFile(this, !1);
		},
		onProgress: function(e) {
			var t = e.target;
			t.oncanplaythrough = null, t.onerror = null, this.filesLoaded++, this.percentComplete = Math.min(this.filesLoaded / this.filesTotal, 1), this.loader.emit(r.FILE_PROGRESS, this, this.percentComplete), this.filesLoaded === this.filesTotal && this.onLoad();
		},
		load: function() {
			this.data = [];
			var e = this.config && this.config.instances || 1;
			this.filesTotal = e, this.filesLoaded = 0, this.percentComplete = 0;
			for (var t = 0; t < e; t++) {
				var n = new Audio();
				n.dataset || (n.dataset = {}), n.dataset.name = this.key + ("0" + t).slice(-2), n.dataset.used = "false", this.locked ? n.dataset.locked = "true" : (n.dataset.locked = "false", n.preload = "auto", n.oncanplaythrough = this.onProgress.bind(this), n.onerror = this.onError.bind(this)), this.data.push(n);
			}
			for (t = 0; t < this.data.length; t++) n = this.data[t], n.src = s(this, this.loader.baseURL), this.locked || n.load();
			this.locked && setTimeout(this.onLoad.bind(this));
		}
	});
})), eh = /* @__PURE__ */ e(((e, t) => {
	var n = c(), r = Hm(), i = qm(), o = $(), s = V(), l = $m(), u = a(), d = new n({
		Extends: i,
		initialize: function(e, t, n, r, a) {
			if (u(t)) {
				var o = t;
				t = s(o, "key"), r = s(o, "xhrSettings"), a = s(o, "context", a);
			}
			var c = {
				type: "audio",
				cache: e.cacheManager.audio,
				extension: n.type,
				responseType: "arraybuffer",
				key: t,
				url: n.url,
				xhrSettings: r,
				config: { context: a }
			};
			i.call(this, e, c);
		},
		onProcess: function() {
			this.state = r.FILE_PROCESSING;
			var e = this;
			this.config.context.decodeAudioData(this.xhrLoader.response, function(t) {
				e.data = t, e.onProcessComplete();
			}, function(t) {
				console.error("Error decoding audio: " + e.key + " - ", t ? t.message : null), e.onProcessError();
			}), this.config.context = null;
		}
	});
	d.create = function(e, t, n, r, i) {
		var a = e.systems.game, o = a.config.audio, c = a.device.audio;
		u(t) && (n = s(t, "url", []), r = s(t, "config", {}));
		var f = d.getAudioURL(a, n);
		return f ? c.webAudio && !o.disableWebAudio ? new d(e, t, f, i, a.sound.context) : new l(e, t, f, r) : (console.warn("No audio URLs for \"%s\" can play on this device", t), null);
	}, d.getAudioURL = function(e, t) {
		Array.isArray(t) || (t = [t]);
		for (var n = 0; n < t.length; n++) {
			var r = s(t[n], "url", t[n]);
			if (r.indexOf("blob:") === 0 || r.indexOf("data:") === 0) return {
				url: r,
				type: ""
			};
			var i = r.match(/\.([a-zA-Z0-9]+)($|\?)/);
			if (i = s(t[n], "type", i ? i[1] : "").toLowerCase(), e.device.audio[i]) return {
				url: r,
				type: i
			};
		}
		return null;
	}, o.register("audio", function(e, t, n, r) {
		var i = this.systems.game, a = i.config.audio, o = i.device.audio;
		if (a.noAudio || !o.webAudio && !o.audioData) return this;
		var s;
		if (Array.isArray(e)) for (var c = 0; c < e.length; c++) s = d.create(this, e[c]), s && this.addFile(s);
		else s = d.create(this, e, t, n, r), s && this.addFile(s);
		return this;
	}), t.exports = d;
})), th = /* @__PURE__ */ e((() => {
	var e = eh(), t = c(), n = $(), r = V(), i = a(), o = Jm(), s = Zm(), l = new t({
		Extends: s,
		initialize: function(t, n, a, c, l, u, d) {
			if (i(n)) {
				var f = n;
				n = r(f, "key"), a = r(f, "jsonURL"), c = r(f, "audioURL"), l = r(f, "audioConfig"), u = r(f, "audioXhrSettings"), d = r(f, "jsonXhrSettings");
			}
			var p;
			if (!c) p = new o(t, n, a, d), s.call(this, t, "audiosprite", n, [p]), this.config.resourceLoad = !0, this.config.audioConfig = l, this.config.audioXhrSettings = u;
			else {
				var m = e.create(t, n, c, l, u);
				m && (p = new o(t, n, a, d), s.call(this, t, "audiosprite", n, [m, p]), this.config.resourceLoad = !1);
			}
		},
		onFileComplete: function(t) {
			if (this.files.indexOf(t) !== -1 && (this.pending--, this.config.resourceLoad && t.type === "json" && t.data.hasOwnProperty("resources"))) {
				var n = t.data.resources, i = r(this.config, "audioConfig"), a = r(this.config, "audioXhrSettings"), o = e.create(this.loader, t.key, n, i, a);
				o && (this.addToMultiFile(o), this.loader.addFile(o));
			}
		},
		addToCache: function() {
			if (this.isReadyToProcess()) {
				var e = this.files[0], t = this.files[1];
				e.addToCache(), t.addToCache(), this.complete = !0;
			}
		}
	});
	n.register("audioSprite", function(e, t, n, r, i, a) {
		var o = this.systems.game, s = o.config.audio, c = o.device.audio;
		if (s && s.noAudio || !c.webAudio && !c.audioData) return this;
		var u;
		if (Array.isArray(e)) for (var d = 0; d < e.length; d++) u = new l(this, e[d]), u.files && this.addFile(u.files);
		else u = new l(this, e, t, n, r, i, a), u.files && this.addFile(u.files);
		return this;
	});
})), nh = /* @__PURE__ */ e(((e, t) => {
	var n = c(), r = $(), i = V(), o = Xm(), s = a(), l = Jm(), u = Zm(), d = new n({
		Extends: u,
		initialize: function(e, t, n, r, a, o, c) {
			if (s(t)) {
				var d = t;
				t = i(d, "key"), n = i(d, "url", !1) ? i(d, "url") : i(d, "atlasURL"), o = i(d, "xhrSettings"), r = i(d, "path"), a = i(d, "baseURL"), c = i(d, "textureXhrSettings");
			}
			var f = new l(e, t, n, o);
			u.call(this, e, "multiatlas", t, [f]), this.config.path = r, this.config.baseURL = a, this.config.textureXhrSettings = c;
		},
		onFileComplete: function(e) {
			if (this.files.indexOf(e) !== -1 && (this.pending--, e.type === "json" && e.data.hasOwnProperty("textures"))) {
				var t = e.data.textures, n = this.config, r = this.loader, a = r.baseURL, s = r.path, c = r.prefix, l = i(n, "baseURL", this.baseURL), u = i(n, "path", this.path), d = i(n, "prefix", this.prefix), f = i(n, "textureXhrSettings");
				r.setBaseURL(l), r.setPath(u), r.setPrefix(d);
				for (var p = 0; p < t.length; p++) {
					var m = t[p].image, h = "MA" + this.multiKeyIndex + "_" + m, g = new o(r, h, m, f);
					if (this.addToMultiFile(g), r.addFile(g), t[p].normalMap) {
						var _ = new o(r, h, t[p].normalMap, f);
						_.type = "normalMap", g.setLink(_), this.addToMultiFile(_), r.addFile(_);
					}
				}
				r.setBaseURL(a), r.setPath(s), r.setPrefix(c);
			}
		},
		addToCache: function() {
			if (this.isReadyToProcess()) {
				for (var e = this.files[0], t = [], n = [], r = [], i = 1; i < this.files.length; i++) {
					var a = this.files[i];
					if (a.type !== "normalMap") for (var o = a.key.indexOf("_"), s = a.key.substr(o + 1), c = a.data, l = 0; l < e.data.textures.length; l++) {
						var u = e.data.textures[l];
						if (u.image === s) {
							n.push(c), t.push(u), a.linkFile && r.push(a.linkFile.data);
							break;
						}
					}
				}
				r.length === 0 && (r = void 0), this.loader.textureManager.addAtlasJSONArray(this.key, n, t, r), this.complete = !0;
			}
		}
	});
	r.register("multiatlas", function(e, t, n, r, i) {
		var a;
		if (Array.isArray(e)) for (var o = 0; o < e.length; o++) a = new d(this, e[o]), this.addFile(a.files);
		else a = new d(this, e, t, n, r, i), this.addFile(a.files);
		return this;
	}), t.exports = d;
})), rh = /* @__PURE__ */ e(((e, t) => {
	var n = c(), r = Hm(), i = qm(), o = $(), s = V(), l = a(), u = new n({
		Extends: i,
		initialize: function(e, t, n, a, o, c) {
			var u = "js";
			if (l(t)) {
				var d = t;
				t = s(d, "key"), n = s(d, "url"), c = s(d, "xhrSettings"), u = s(d, "extension", u), a = s(d, "start"), o = s(d, "mapping");
			}
			var f = {
				type: "plugin",
				cache: !1,
				extension: u,
				responseType: "text",
				key: t,
				url: n,
				xhrSettings: c,
				config: {
					start: a,
					mapping: o
				}
			};
			i.call(this, e, f), typeof n == "function" && (this.data = n, this.state = r.FILE_POPULATED);
		},
		onProcess: function() {
			var e = this.loader.systems.plugins, t = this.config, n = s(t, "start", !1), i = s(t, "mapping", null);
			if (this.state === r.FILE_POPULATED) e.install(this.key, this.data, n, i);
			else {
				this.state = r.FILE_PROCESSING, this.data = document.createElement("script"), this.data.language = "javascript", this.data.type = "text/javascript", this.data.defer = !1, this.data.text = this.xhrLoader.responseText, document.head.appendChild(this.data);
				var a = e.install(this.key, window[this.key], n, i);
				(n || i) && (this.loader.systems[i] = a, this.loader.scene[i] = a);
			}
			this.onProcessComplete();
		}
	});
	o.register("plugin", function(e, t, n, r, i) {
		if (Array.isArray(e)) for (var a = 0; a < e.length; a++) this.addFile(new u(this, e[a]));
		else this.addFile(new u(this, e, t, n, r, i));
		return this;
	}), t.exports = u;
})), ih = /* @__PURE__ */ e(((e, t) => {
	var n = c(), r = Hm(), i = qm(), o = $(), s = V(), l = a(), u = new n({
		Extends: i,
		initialize: function(e, t, n, r, a) {
			var o = "js";
			if (l(t)) {
				var c = t;
				t = s(c, "key"), n = s(c, "url"), r = s(c, "type", "script"), a = s(c, "xhrSettings"), o = s(c, "extension", o);
			} else r === void 0 && (r = "script");
			var u = {
				type: r,
				cache: !1,
				extension: o,
				responseType: "text",
				key: t,
				url: n,
				xhrSettings: a
			};
			i.call(this, e, u);
		},
		onProcess: function() {
			this.state = r.FILE_PROCESSING, this.data = document.createElement("script"), this.data.language = "javascript", this.data.type = "text/javascript", this.data.defer = !1, this.data.text = this.xhrLoader.responseText, document.head.appendChild(this.data), this.onProcessComplete();
		}
	});
	o.register("script", function(e, t, n, r) {
		if (Array.isArray(e)) for (var i = 0; i < e.length; i++) this.addFile(new u(this, e[i]));
		else this.addFile(new u(this, e, t, n, r));
		return this;
	}), t.exports = u;
})), ah = /* @__PURE__ */ e(((e, t) => {
	var n = c(), r = Hm(), i = $(), a = Xm(), o = new n({
		Extends: a,
		initialize: function(e, t, n, r, i) {
			a.call(this, e, t, n, i, r), this.type = "spritesheet";
		},
		addToCache: function() {
			var e = this.linkFile;
			e ? e.state >= r.FILE_COMPLETE && (this.type === "normalMap" ? this.cache.addSpriteSheet(this.key, e.data, this.config, this.data) : this.cache.addSpriteSheet(this.key, this.data, this.config, e.data)) : this.cache.addSpriteSheet(this.key, this.data, this.config);
		}
	});
	i.register("spritesheet", function(e, t, n, r) {
		if (Array.isArray(e)) for (var i = 0; i < e.length; i++) this.addFile(new o(this, e[i]));
		else this.addFile(new o(this, e, t, n, r));
		return this;
	}), t.exports = o;
})), oh = /* @__PURE__ */ e(((e, t) => {
	var n = c(), r = Hm(), i = qm(), o = $(), s = V(), l = a(), u = new n({
		Extends: i,
		initialize: function(e, t, n, r) {
			var a = "text", o = "txt", c = e.cacheManager.text;
			if (l(t)) {
				var u = t;
				t = s(u, "key"), n = s(u, "url"), r = s(u, "xhrSettings"), o = s(u, "extension", o), a = s(u, "type", a), c = s(u, "cache", c);
			}
			var d = {
				type: a,
				cache: c,
				extension: o,
				responseType: "text",
				key: t,
				url: n,
				xhrSettings: r
			};
			i.call(this, e, d);
		},
		onProcess: function() {
			this.state = r.FILE_PROCESSING, this.data = this.xhrLoader.responseText, this.onProcessComplete();
		}
	});
	o.register("text", function(e, t, n) {
		if (Array.isArray(e)) for (var r = 0; r < e.length; r++) this.addFile(new u(this, e[r]));
		else this.addFile(new u(this, e, t, n));
		return this;
	}), t.exports = u;
})), sh = /* @__PURE__ */ e(((e, t) => {
	var n = c(), r = Hm(), i = qm(), o = $(), s = V(), l = a(), u = Rc(), d = new n({
		Extends: i,
		initialize: function(e, t, n, r) {
			var a = "xml";
			if (l(t)) {
				var o = t;
				t = s(o, "key"), n = s(o, "url"), r = s(o, "xhrSettings"), a = s(o, "extension", a);
			}
			var c = {
				type: "xml",
				cache: e.cacheManager.xml,
				extension: a,
				responseType: "text",
				key: t,
				url: n,
				xhrSettings: r
			};
			i.call(this, e, c);
		},
		onProcess: function() {
			this.state = r.FILE_PROCESSING, this.data = u(this.xhrLoader.responseText), this.data ? this.onProcessComplete() : this.onProcessError();
		}
	});
	o.register("xml", function(e, t, n) {
		if (Array.isArray(e)) for (var r = 0; r < e.length; r++) this.addFile(new d(this, e[r]));
		else this.addFile(new d(this, e, t, n));
		return this;
	}), t.exports = d;
})), ch = /* @__PURE__ */ e(((e, t) => {
	var n = new (c())({
		initialize: function(e) {
			if (this.entries = [], Array.isArray(e)) for (var t = 0; t < e.length; t++) this.set(e[t]);
		},
		set: function(e) {
			return this.entries.indexOf(e) === -1 && this.entries.push(e), this;
		},
		get: function(e, t) {
			for (var n = 0; n < this.entries.length; n++) {
				var r = this.entries[n];
				if (r[e] === t) return r;
			}
		},
		getArray: function() {
			return this.entries.slice(0);
		},
		delete: function(e) {
			var t = this.entries.indexOf(e);
			return t > -1 && this.entries.splice(t, 1), this;
		},
		dump: function() {
			console.group("Set");
			for (var e = 0; e < this.entries.length; e++) {
				var t = this.entries[e];
				console.log(t);
			}
			console.groupEnd();
		},
		each: function(e, t) {
			var n, r = this.entries.slice(), i = r.length;
			if (t) for (n = 0; n < i && e.call(t, r[n], n) !== !1; n++);
			else for (n = 0; n < i && e(r[n], n) !== !1; n++);
			return this;
		},
		iterate: function(e, t) {
			var n, r = this.entries.length;
			if (t) for (n = 0; n < r && e.call(t, this.entries[n], n) !== !1; n++);
			else for (n = 0; n < r && e(this.entries[n], n) !== !1; n++);
			return this;
		},
		iterateLocal: function(e) {
			var t, n = [];
			for (t = 1; t < arguments.length; t++) n.push(arguments[t]);
			var r = this.entries.length;
			for (t = 0; t < r; t++) {
				var i = this.entries[t];
				i[e].apply(i, n);
			}
			return this;
		},
		clear: function() {
			return this.entries.length = 0, this;
		},
		contains: function(e) {
			return this.entries.indexOf(e) > -1;
		},
		union: function(e) {
			var t = new n();
			return e.entries.forEach(function(e) {
				t.set(e);
			}), this.entries.forEach(function(e) {
				t.set(e);
			}), t;
		},
		intersect: function(e) {
			var t = new n();
			return this.entries.forEach(function(n) {
				e.contains(n) && t.set(n);
			}), t;
		},
		difference: function(e) {
			var t = new n();
			return this.entries.forEach(function(n) {
				e.contains(n) || t.set(n);
			}), t;
		},
		size: {
			get: function() {
				return this.entries.length;
			},
			set: function(e) {
				return e < this.entries.length ? this.entries.length = e : this.entries.length;
			}
		}
	});
	t.exports = n;
})), lh = /* @__PURE__ */ e(((e, t) => {
	var n = c(), r = Hm(), i = ch(), o = D(), s = au(), l = $(), u = V(), d = C(), f = a(), p = q(), m = J(), h = Wm(), g = new n({
		Extends: o,
		initialize: function(e) {
			o.call(this);
			var t = e.sys.game.config, n = e.sys.settings.loader;
			this.scene = e, this.systems = e.sys, this.cacheManager = e.sys.cache, this.textureManager = e.sys.textures, this.sceneManager = e.sys.game.scene, l.install(this), this.prefix = "", this.path = "", this.baseURL = "", this.setBaseURL(u(n, "baseURL", t.loaderBaseURL)), this.setPath(u(n, "path", t.loaderPath)), this.setPrefix(u(n, "prefix", t.loaderPrefix)), this.maxParallelDownloads = u(n, "maxParallelDownloads", t.loaderMaxParallelDownloads), this.xhr = h(u(n, "responseType", t.loaderResponseType), u(n, "async", t.loaderAsync), u(n, "user", t.loaderUser), u(n, "password", t.loaderPassword), u(n, "timeout", t.loaderTimeout), u(n, "withCredentials", t.loaderWithCredentials)), this.crossOrigin = u(n, "crossOrigin", t.loaderCrossOrigin), this.imageLoadType = u(n, "imageLoadType", t.loaderImageLoadType), this.localSchemes = u(n, "localScheme", t.loaderLocalScheme), this.totalToLoad = 0, this.progress = 0, this.list = new i(), this.inflight = new i(), this.queue = new i(), this._deleteQueue = new i(), this.totalFailed = 0, this.totalComplete = 0, this.state = r.LOADER_IDLE, this.multiKeyIndex = 0, this.maxRetries = u(n, "maxRetries", t.loaderMaxRetries), e.sys.events.once(m.BOOT, this.boot, this), e.sys.events.on(m.START, this.pluginStart, this);
		},
		boot: function() {
			this.systems.events.once(m.DESTROY, this.destroy, this);
		},
		pluginStart: function() {
			this.systems.events.once(m.SHUTDOWN, this.shutdown, this);
		},
		setBaseURL: function(e) {
			return e === void 0 && (e = ""), e !== "" && e.substr(-1) !== "/" && (e = e.concat("/")), this.baseURL = e, this;
		},
		setPath: function(e) {
			return e === void 0 && (e = ""), e !== "" && e.substr(-1) !== "/" && (e = e.concat("/")), this.path = e, this;
		},
		setPrefix: function(e) {
			return e === void 0 && (e = ""), this.prefix = e, this;
		},
		setCORS: function(e) {
			return this.crossOrigin = e, this;
		},
		addFile: function(e) {
			Array.isArray(e) || (e = [e]);
			for (var t = 0; t < e.length; t++) {
				var n = e[t];
				this.keyExists(n) || (this.list.set(n), this.emit(s.ADD, n.key, n.type, this, n), this.isLoading() && (this.totalToLoad++, this.updateProgress()));
			}
		},
		keyExists: function(e) {
			var t = e.hasCacheConflict();
			return t || this.list.iterate(function(n) {
				if (n.type === e.type && n.key === e.key) return t = !0, !1;
			}), !t && this.isLoading() && (this.inflight.iterate(function(n) {
				if (n.type === e.type && n.key === e.key) return t = !0, !1;
			}), this.queue.iterate(function(n) {
				if (n.type === e.type && n.key === e.key) return t = !0, !1;
			})), t;
		},
		addPack: function(e, t) {
			if (typeof t == "string") {
				var n = d(e, t);
				n && (e = { packKey: n });
			}
			var r = 0, i = this.baseURL, a = this.path, o = this.prefix;
			for (var s in e) if (Object.prototype.hasOwnProperty.call(e, s)) {
				var c = e[s], l = u(c, "baseURL", i), f = u(c, "path", a), p = u(c, "prefix", o), m = u(c, "files", null), h = u(c, "defaultType", "void");
				if (Array.isArray(m)) {
					this.setBaseURL(l), this.setPath(f), this.setPrefix(p);
					for (var g = 0; g < m.length; g++) {
						var _ = m[g], v = _.hasOwnProperty("type") ? _.type : h;
						this[v] && (this[v](_), r++);
					}
				}
			}
			return this.setBaseURL(i), this.setPath(a), this.setPrefix(o), r > 0;
		},
		removePack: function(e, t) {
			var n = this.systems.anims, r = this.cacheManager, i = this.textureManager, a = {
				animation: "json",
				aseprite: "json",
				audio: "audio",
				audioSprite: "audio",
				binary: "binary",
				bitmapFont: "bitmapFont",
				css: null,
				glsl: "shader",
				html: "html",
				json: "json",
				obj: "obj",
				plugin: null,
				scenePlugin: null,
				script: null,
				spine: "json",
				text: "text",
				tilemapCSV: "tilemap",
				tilemapImpact: "tilemap",
				tilemapTiledJSON: "tilemap",
				video: "video",
				xml: "xml"
			}, o;
			if (f(e)) o = e;
			else if (o = r.json.get(e), !o) {
				console.warn("Asset Pack not found in JSON cache:", e);
				return;
			}
			for (var s in t && (o = { _: o[t] }), o) {
				var c = o[s], l = u(c, "prefix", ""), d = u(c, "files"), p = u(c, "defaultType");
				if (Array.isArray(d)) for (var m = 0; m < d.length; m++) {
					var h = d[m], g = h.hasOwnProperty("type") ? h.type : p;
					if (!g) console.warn("No type:", h);
					else {
						var _ = l + h.key;
						if (g === "animation" && n.remove(_), !((g === "aseprite" || g === "atlas" || g === "atlasXML" || g === "htmlTexture" || g === "image" || g === "multiatlas" || g === "spritesheet" || g === "svg" || g === "texture" || g === "unityAtlas") && (i.remove(_), !a[g]))) {
							if (g === "pack") this.removePack(_, h.dataKey);
							else {
								if (g === "spine") {
									var v = r.custom.spine.get(_);
									if (!v) continue;
									var y = v.prefix === void 0 ? "" : v.prefix;
									r.custom.spine.remove(_);
									var b = r.custom.spineTextures.get(_);
									if (!b) continue;
									r.custom.spineTextures.remove(_);
									for (var x = 0; x < b.pages.length; x++) {
										var S = y + b.pages[x].name, C = _ + ":" + S;
										i.exists(C) ? i.remove(C) : i.remove(S);
									}
								}
								var w = a[g];
								w !== null && (w ? r[w].remove(_) : console.warn("Unknown type:", g));
							}
						}
					}
				}
			}
		},
		isLoading: function() {
			return this.state === r.LOADER_LOADING || this.state === r.LOADER_PROCESSING;
		},
		isReady: function() {
			return this.state === r.LOADER_IDLE || this.state === r.LOADER_COMPLETE;
		},
		start: function() {
			this.isReady() && (this.progress = 0, this.totalFailed = 0, this.totalComplete = 0, this.totalToLoad = this.list.size, this.emit(s.START, this), this.list.size === 0 ? this.loadComplete() : (this.state = r.LOADER_LOADING, this.inflight.clear(), this.queue.clear(), this.updateProgress(), this.checkLoadQueue(), this.systems.events.on(m.UPDATE, this.update, this)));
		},
		updateProgress: function() {
			this.progress = 1 - (this.list.size + this.inflight.size) / this.totalToLoad, this.emit(s.PROGRESS, this.progress);
		},
		update: function() {
			this.state === r.LOADER_LOADING && this.list.size > 0 && this.inflight.size < this.maxParallelDownloads && this.checkLoadQueue();
		},
		checkLoadQueue: function() {
			this.list.each(function(e) {
				if ((e.state === r.FILE_POPULATED || e.state === r.FILE_PENDING && this.inflight.size < this.maxParallelDownloads) && (this.inflight.set(e), this.list.delete(e), e.crossOrigin ||= this.crossOrigin, e.load()), this.inflight.size === this.maxParallelDownloads) return !1;
			}, this);
		},
		nextFile: function(e, t) {
			this.inflight && (this.inflight.delete(e), this.updateProgress(), t ? (this.totalComplete++, this.queue.set(e), this.emit(s.FILE_LOAD, e), e.onProcess()) : (this.totalFailed++, this._deleteQueue.set(e), this.emit(s.FILE_LOAD_ERROR, e), this.fileProcessComplete(e)));
		},
		fileProcessComplete: function(e) {
			this.scene && this.systems && this.systems.game && !this.systems.game.pendingDestroy && (e.state === r.FILE_ERRORED ? e.multiFile && e.multiFile.onFileFailed(e) : e.state === r.FILE_COMPLETE && (e.multiFile ? e.multiFile.isReadyToProcess() && (e.multiFile.addToCache(), e.multiFile.pendingDestroy()) : (e.addToCache(), e.pendingDestroy())), this.queue.delete(e), this.list.size === 0 && this.inflight.size === 0 && this.queue.size === 0 && this.loadComplete());
		},
		loadComplete: function() {
			this.emit(s.POST_PROCESS, this), this.list.clear(), this.inflight.clear(), this.queue.clear(), this.progress = 1, this.state = r.LOADER_COMPLETE, this.systems.events.off(m.UPDATE, this.update, this), this._deleteQueue.iterateLocal("destroy"), this._deleteQueue.clear(), this.emit(s.COMPLETE, this, this.totalComplete, this.totalFailed);
		},
		flagForRemoval: function(e) {
			this._deleteQueue.set(e);
		},
		saveJSON: function(e, t) {
			return this.save(JSON.stringify(e), t);
		},
		save: function(e, t, n) {
			t === void 0 && (t = "file.json"), n === void 0 && (n = "application/json");
			var r = new Blob([e], { type: n }), i = URL.createObjectURL(r), a = document.createElement("a");
			return a.download = t, a.textContent = "Download " + t, a.href = i, a.click(), this;
		},
		reset: function() {
			this.list.clear(), this.inflight.clear(), this.queue.clear();
			var e = this.systems.game.config, t = this.systems.settings.loader;
			this.setBaseURL(u(t, "baseURL", e.loaderBaseURL)), this.setPath(u(t, "path", e.loaderPath)), this.setPrefix(u(t, "prefix", e.loaderPrefix)), this.state = r.LOADER_IDLE;
		},
		shutdown: function() {
			this.reset(), this.state = r.LOADER_SHUTDOWN, this.removeAllListeners(), this.systems.events.off(m.UPDATE, this.update, this), this.systems.events.off(m.SHUTDOWN, this.shutdown, this);
		},
		destroy: function() {
			this.shutdown(), this.state = r.LOADER_DESTROYED, this.systems.events.off(m.UPDATE, this.update, this), this.systems.events.off(m.START, this.pluginStart, this), this.list = null, this.inflight = null, this.queue = null, this.scene = null, this.systems = null, this.textureManager = null, this.cacheManager = null, this.sceneManager = null;
		}
	});
	p.register("Loader", g, "load"), t.exports = g;
})), uh = /* @__PURE__ */ e(((e, t) => {
	t.exports = new (c())({
		initialize: function(e) {
			this.pluginManager = e, this.game = e.game;
		},
		init: function() {},
		start: function() {},
		stop: function() {},
		destroy: function() {
			this.pluginManager = null, this.game = null, this.scene = null, this.systems = null;
		}
	});
})), dh = /* @__PURE__ */ e(((e, t) => {
	var n = uh(), r = c(), i = J();
	t.exports = new r({
		Extends: n,
		initialize: function(e, t, r) {
			n.call(this, t), this.scene = e, this.systems = e.sys, this.pluginKey = r, e.sys.events.once(i.BOOT, this.boot, this);
		},
		boot: function() {},
		destroy: function() {
			this.pluginManager = null, this.game = null, this.scene = null, this.systems = null;
		}
	});
})), fh = /* @__PURE__ */ e(((e, t) => {
	t.exports = {
		BasePlugin: uh(),
		DefaultPlugins: zi(),
		PluginCache: q(),
		PluginManager: Gl(),
		ScenePlugin: dh()
	};
})), ph = /* @__PURE__ */ e(((e, t) => {
	t.exports = {
		Canvas: bo(),
		WebGL: ic()
	};
})), mh = /* @__PURE__ */ e(((e, t) => {
	t.exports = {
		CanvasRenderer: Lo(),
		GetBlendModes: Oo(),
		SetTransform: sf()
	};
})), hh = /* @__PURE__ */ e(((e, t) => {
	var n = _o(), r = o(), i = {
		FX: As(),
		BitmapMaskPipeline: Qo(),
		Events: Yo(),
		FXPipeline: Xs(),
		LightPipeline: Zs(),
		MobilePipeline: Qs(),
		MultiPipeline: Fs(),
		PointLightPipeline: $s(),
		PostFXPipeline: Q(),
		PreFXPipeline: Rs(),
		RopePipeline: ec(),
		SinglePipeline: tc(),
		UtilityPipeline: nc()
	};
	i = r(!1, i, n), t.exports = i;
})), gh = /* @__PURE__ */ e(((e, t) => {
	t.exports = {
		WebGLAttribLocationWrapper: lc(),
		WebGLBufferWrapper: ac(),
		WebGLProgramWrapper: oc(),
		WebGLTextureWrapper: sc(),
		WebGLFramebufferWrapper: cc(),
		WebGLUniformLocationWrapper: uc()
	};
})), _h = /* @__PURE__ */ e(((e, t) => {
	var n = Vo(), r = o(), i = {
		PipelineManager: rc(),
		Pipelines: hh(),
		RenderTarget: Ro(),
		Utils: Z(),
		WebGLPipeline: Zo(),
		WebGLRenderer: dc(),
		WebGLShader: Xo(),
		Wrappers: gh()
	};
	i = r(!1, i, n), t.exports = i;
})), vh = /* @__PURE__ */ e(((e, t) => {
	t.exports = {
		Events: Do(),
		Snapshot: ph()
	}, t.exports.Canvas = mh(), t.exports.WebGL = _h();
})), yh = /* @__PURE__ */ e(((e, t) => {
	var n = o(), r = Fc(), i = {
		Center: jc(),
		Events: Ii(),
		Orientation: Mc(),
		ScaleManager: ql(),
		ScaleModes: Nc(),
		Zoom: Pc()
	};
	i = n(!1, i, r.CENTER), i = n(!1, i, r.ORIENTATION), i = n(!1, i, r.SCALE_MODE), i = n(!1, i, r.ZOOM), t.exports = i;
})), bh = /* @__PURE__ */ e(((e, t) => {
	var n = s(), r = c(), i = J(), a = V(), o = q(), l = new r({
		initialize: function(e) {
			this.scene = e, this.systems = e.sys, this.settings = e.sys.settings, this.key = e.sys.settings.key, this.manager = e.sys.game.scene, this.transitionProgress = 0, this._elapsed = 0, this._target = null, this._duration = 0, this._onUpdate, this._onUpdateScope, this._willSleep = !1, this._willRemove = !1, e.sys.events.once(i.BOOT, this.boot, this), e.sys.events.on(i.START, this.pluginStart, this);
		},
		boot: function() {
			this.systems.events.once(i.DESTROY, this.destroy, this);
		},
		pluginStart: function() {
			this._target = null, this.systems.events.once(i.SHUTDOWN, this.shutdown, this);
		},
		start: function(e, t) {
			return e === void 0 && (e = this.key), this.manager.queueOp("stop", this.key), this.manager.queueOp("start", e, t), this;
		},
		restart: function(e) {
			var t = this.key;
			return this.manager.queueOp("stop", t), this.manager.queueOp("start", t, e), this;
		},
		transition: function(e) {
			e === void 0 && (e = {});
			var t = a(e, "target", !1), n = this.manager.getScene(t);
			if (!t || !this.checkValidTransition(n)) return !1;
			var r = a(e, "duration", 1e3);
			this._elapsed = 0, this._target = n, this._duration = r, this._willSleep = a(e, "sleep", !1), this._willRemove = a(e, "remove", !1);
			var o = a(e, "onUpdate", null);
			o && (this._onUpdate = o, this._onUpdateScope = a(e, "onUpdateScope", this.scene));
			var s = a(e, "allowInput", !1);
			this.settings.transitionAllowInput = s;
			var c = n.sys.settings;
			c.isTransition = !0, c.transitionFrom = this.scene, c.transitionDuration = r, c.transitionAllowInput = s, a(e, "moveAbove", !1) ? this.manager.moveAbove(this.key, t) : a(e, "moveBelow", !1) && this.manager.moveBelow(this.key, t), n.sys.isSleeping() ? n.sys.wake(a(e, "data")) : this.manager.start(t, a(e, "data"));
			var l = a(e, "onStart", null), u = a(e, "onStartScope", this.scene);
			return l && l.call(u, this.scene, n, r), this.systems.events.emit(i.TRANSITION_OUT, n, r), !0;
		},
		checkValidTransition: function(e) {
			return !(!e || e.sys.isActive() || e.sys.isTransitioning() || e === this.scene || this.systems.isTransitioning());
		},
		step: function(e, t) {
			this._elapsed += t, this.transitionProgress = n(this._elapsed / this._duration, 0, 1), this._onUpdate && this._onUpdate.call(this._onUpdateScope, this.transitionProgress), this._elapsed >= this._duration && this.transitionComplete();
		},
		transitionComplete: function() {
			var e = this._target.sys, t = this._target.sys.settings;
			e.events.emit(i.TRANSITION_COMPLETE, this.scene), t.isTransition = !1, t.transitionFrom = null, this._duration = 0, this._target = null, this._onUpdate = null, this._onUpdateScope = null, this._willRemove ? this.manager.remove(this.key) : this._willSleep ? this.systems.sleep() : this.manager.stop(this.key);
		},
		add: function(e, t, n, r) {
			return this.manager.add(e, t, n, r);
		},
		launch: function(e, t) {
			return e && e !== this.key && this.manager.queueOp("start", e, t), this;
		},
		run: function(e, t) {
			return e && e !== this.key && this.manager.queueOp("run", e, t), this;
		},
		pause: function(e, t) {
			return e === void 0 && (e = this.key), this.manager.queueOp("pause", e, t), this;
		},
		resume: function(e, t) {
			return e === void 0 && (e = this.key), this.manager.queueOp("resume", e, t), this;
		},
		sleep: function(e, t) {
			return e === void 0 && (e = this.key), this.manager.queueOp("sleep", e, t), this;
		},
		wake: function(e, t) {
			return e === void 0 && (e = this.key), this.manager.queueOp("wake", e, t), this;
		},
		switch: function(e, t) {
			return e !== this.key && this.manager.queueOp("switch", this.key, e, t), this;
		},
		stop: function(e, t) {
			return e === void 0 && (e = this.key), this.manager.queueOp("stop", e, t), this;
		},
		setActive: function(e, t, n) {
			t === void 0 && (t = this.key);
			var r = this.manager.getScene(t);
			return r && r.sys.setActive(e, n), this;
		},
		setVisible: function(e, t) {
			t === void 0 && (t = this.key);
			var n = this.manager.getScene(t);
			return n && n.sys.setVisible(e), this;
		},
		isSleeping: function(e) {
			return e === void 0 && (e = this.key), this.manager.isSleeping(e);
		},
		isActive: function(e) {
			return e === void 0 && (e = this.key), this.manager.isActive(e);
		},
		isPaused: function(e) {
			return e === void 0 && (e = this.key), this.manager.isPaused(e);
		},
		isVisible: function(e) {
			return e === void 0 && (e = this.key), this.manager.isVisible(e);
		},
		swapPosition: function(e, t) {
			return t === void 0 && (t = this.key), e !== t && this.manager.swapPosition(e, t), this;
		},
		moveAbove: function(e, t) {
			return t === void 0 && (t = this.key), e !== t && this.manager.moveAbove(e, t), this;
		},
		moveBelow: function(e, t) {
			return t === void 0 && (t = this.key), e !== t && this.manager.moveBelow(e, t), this;
		},
		remove: function(e) {
			return e === void 0 && (e = this.key), this.manager.remove(e), this;
		},
		moveUp: function(e) {
			return e === void 0 && (e = this.key), this.manager.moveUp(e), this;
		},
		moveDown: function(e) {
			return e === void 0 && (e = this.key), this.manager.moveDown(e), this;
		},
		bringToTop: function(e) {
			return e === void 0 && (e = this.key), this.manager.bringToTop(e), this;
		},
		sendToBack: function(e) {
			return e === void 0 && (e = this.key), this.manager.sendToBack(e), this;
		},
		get: function(e) {
			return this.manager.getScene(e);
		},
		getStatus: function(e) {
			var t = this.manager.getScene(e);
			if (t) return t.sys.getStatus();
		},
		getIndex: function(e) {
			return e === void 0 && (e = this.key), this.manager.getIndex(e);
		},
		shutdown: function() {
			var e = this.systems.events;
			e.off(i.SHUTDOWN, this.shutdown, this), e.off(i.TRANSITION_OUT);
		},
		destroy: function() {
			this.shutdown(), this.scene.sys.events.off(i.START, this.start, this), this.scene = null, this.systems = null, this.settings = null, this.manager = null;
		}
	});
	o.register("ScenePlugin", l, "scenePlugin"), t.exports = l;
})), xh = /* @__PURE__ */ e(((e, t) => {
	var n = Jl(), r = o(), i = {
		Events: J(),
		GetPhysicsPlugins: su(),
		GetScenePlugins: cu(),
		SceneManager: hu(),
		ScenePlugin: bh(),
		Settings: fu(),
		Systems: pu()
	};
	i = r(!1, i, n), t.exports = i;
})), Sh = /* @__PURE__ */ e(((e, t) => {
	var n = Qe();
	function r(e) {
		var t = [
			".left",
			".top",
			".right",
			".bottom"
		];
		if (!(this instanceof r)) return new r(e, t);
		this._maxEntries = Math.max(4, e || 9), this._minEntries = Math.max(2, Math.ceil(this._maxEntries * .4)), this.clear();
	}
	r.prototype = {
		all: function() {
			return this._all(this.data, []);
		},
		search: function(e) {
			var t = this.data, n = [], r = this.toBBox;
			if (!h(e, t)) return n;
			for (var i = [], a, o, s, c; t;) {
				for (a = 0, o = t.children.length; a < o; a++) s = t.children[a], c = t.leaf ? r(s) : s, h(e, c) && (t.leaf ? n.push(s) : m(e, c) ? this._all(s, n) : i.push(s));
				t = i.pop();
			}
			return n;
		},
		collides: function(e) {
			var t = this.data, n = this.toBBox;
			if (!h(e, t)) return !1;
			for (var r = [], i, a, o, s; t;) {
				for (i = 0, a = t.children.length; i < a; i++) if (o = t.children[i], s = t.leaf ? n(o) : o, h(e, s)) {
					if (t.leaf || m(e, s)) return !0;
					r.push(o);
				}
				t = r.pop();
			}
			return !1;
		},
		load: function(e) {
			if (!(e && e.length)) return this;
			if (e.length < this._minEntries) {
				for (var t = 0, n = e.length; t < n; t++) this.insert(e[t]);
				return this;
			}
			var r = this._build(e.slice(), 0, e.length - 1, 0);
			if (!this.data.children.length) this.data = r;
			else if (this.data.height === r.height) this._splitRoot(this.data, r);
			else {
				if (this.data.height < r.height) {
					var i = this.data;
					this.data = r, r = i;
				}
				this._insert(r, this.data.height - r.height - 1, !0);
			}
			return this;
		},
		insert: function(e) {
			return e && this._insert(e, this.data.height - 1), this;
		},
		clear: function() {
			return this.data = g([]), this;
		},
		remove: function(e, t) {
			if (!e) return this;
			for (var n = this.data, r = this.toBBox(e), a = [], o = [], s, c, l, u; n || a.length;) {
				if (n || (n = a.pop(), c = a[a.length - 1], s = o.pop(), u = !0), n.leaf && (l = i(e, n.children, t), l !== -1)) return n.children.splice(l, 1), a.push(n), this._condense(a), this;
				!u && !n.leaf && m(n, r) ? (a.push(n), o.push(s), s = 0, c = n, n = n.children[0]) : c ? (s++, n = c.children[s], u = !1) : n = null;
			}
			return this;
		},
		toBBox: function(e) {
			return e;
		},
		compareMinX: c,
		compareMinY: l,
		toJSON: function() {
			return this.data;
		},
		fromJSON: function(e) {
			return this.data = e, this;
		},
		_all: function(e, t) {
			for (var n = []; e;) e.leaf ? t.push.apply(t, e.children) : n.push.apply(n, e.children), e = n.pop();
			return t;
		},
		_build: function(e, t, n, r) {
			var i = n - t + 1, o = this._maxEntries, s;
			if (i <= o) return s = g(e.slice(t, n + 1)), a(s, this.toBBox), s;
			r || (r = Math.ceil(Math.log(i) / Math.log(o)), o = Math.ceil(i / o ** (r - 1))), s = g([]), s.leaf = !1, s.height = r;
			var c = Math.ceil(i / o), l = c * Math.ceil(Math.sqrt(o)), u, d, f, p;
			for (_(e, t, n, l, this.compareMinX), u = t; u <= n; u += l) for (f = Math.min(u + l - 1, n), _(e, u, f, c, this.compareMinY), d = u; d <= f; d += c) p = Math.min(d + c - 1, f), s.children.push(this._build(e, d, p, r - 1));
			return a(s, this.toBBox), s;
		},
		_chooseSubtree: function(e, t, n, r) {
			for (var i, a, o, s, c, l, d, p; r.push(t), !(t.leaf || r.length - 1 === n);) {
				for (d = p = Infinity, i = 0, a = t.children.length; i < a; i++) o = t.children[i], c = u(o), l = f(e, o) - c, l < p ? (p = l, d = c < d ? c : d, s = o) : l === p && c < d && (d = c, s = o);
				t = s || t.children[0];
			}
			return t;
		},
		_insert: function(e, t, n) {
			var r = this.toBBox, i = n ? e : r(e), a = [], o = this._chooseSubtree(i, this.data, t, a);
			for (o.children.push(e), s(o, i); t >= 0 && a[t].children.length > this._maxEntries;) this._split(a, t), t--;
			this._adjustParentBBoxes(i, a, t);
		},
		_split: function(e, t) {
			var n = e[t], r = n.children.length, i = this._minEntries;
			this._chooseSplitAxis(n, i, r);
			var o = this._chooseSplitIndex(n, i, r), s = g(n.children.splice(o, n.children.length - o));
			s.height = n.height, s.leaf = n.leaf, a(n, this.toBBox), a(s, this.toBBox), t ? e[t - 1].children.push(s) : this._splitRoot(n, s);
		},
		_splitRoot: function(e, t) {
			this.data = g([e, t]), this.data.height = e.height + 1, this.data.leaf = !1, a(this.data, this.toBBox);
		},
		_chooseSplitIndex: function(e, t, n) {
			var r, i, a, s, c, l = d = Infinity, d, f;
			for (r = t; r <= n - t; r++) i = o(e, 0, r, this.toBBox), a = o(e, r, n, this.toBBox), s = p(i, a), c = u(i) + u(a), s < l ? (l = s, f = r, d = c < d ? c : d) : s === l && c < d && (d = c, f = r);
			return f;
		},
		_chooseSplitAxis: function(e, t, n) {
			var r = e.leaf ? this.compareMinX : c, i = e.leaf ? this.compareMinY : l;
			this._allDistMargin(e, t, n, r) < this._allDistMargin(e, t, n, i) && e.children.sort(r);
		},
		_allDistMargin: function(e, t, n, r) {
			e.children.sort(r);
			for (var i = this.toBBox, a = o(e, 0, t, i), c = o(e, n - t, n, i), l = d(a) + d(c), u = t, f; u < n - t; u++) f = e.children[u], s(a, e.leaf ? i(f) : f), l += d(a);
			for (u = n - t - 1; u >= t; u--) f = e.children[u], s(c, e.leaf ? i(f) : f), l += d(c);
			return l;
		},
		_adjustParentBBoxes: function(e, t, n) {
			for (var r = n; r >= 0; r--) s(t[r], e);
		},
		_condense: function(e) {
			for (var t = e.length - 1, n; t >= 0; t--) e[t].children.length === 0 ? t > 0 ? (n = e[t - 1].children, n.splice(n.indexOf(e[t]), 1)) : this.clear() : a(e[t], this.toBBox);
		},
		compareMinX: function(e, t) {
			return e.left - t.left;
		},
		compareMinY: function(e, t) {
			return e.top - t.top;
		},
		toBBox: function(e) {
			return {
				minX: e.left,
				minY: e.top,
				maxX: e.right,
				maxY: e.bottom
			};
		}
	};
	function i(e, t, n) {
		if (!n) return t.indexOf(e);
		for (var r = 0; r < t.length; r++) if (n(e, t[r])) return r;
		return -1;
	}
	function a(e, t) {
		o(e, 0, e.children.length, t, e);
	}
	function o(e, t, n, r, i) {
		i ||= g(null), i.minX = Infinity, i.minY = Infinity, i.maxX = -Infinity, i.maxY = -Infinity;
		for (var a = t, o; a < n; a++) o = e.children[a], s(i, e.leaf ? r(o) : o);
		return i;
	}
	function s(e, t) {
		return e.minX = Math.min(e.minX, t.minX), e.minY = Math.min(e.minY, t.minY), e.maxX = Math.max(e.maxX, t.maxX), e.maxY = Math.max(e.maxY, t.maxY), e;
	}
	function c(e, t) {
		return e.minX - t.minX;
	}
	function l(e, t) {
		return e.minY - t.minY;
	}
	function u(e) {
		return (e.maxX - e.minX) * (e.maxY - e.minY);
	}
	function d(e) {
		return e.maxX - e.minX + (e.maxY - e.minY);
	}
	function f(e, t) {
		return (Math.max(t.maxX, e.maxX) - Math.min(t.minX, e.minX)) * (Math.max(t.maxY, e.maxY) - Math.min(t.minY, e.minY));
	}
	function p(e, t) {
		var n = Math.max(e.minX, t.minX), r = Math.max(e.minY, t.minY), i = Math.min(e.maxX, t.maxX), a = Math.min(e.maxY, t.maxY);
		return Math.max(0, i - n) * Math.max(0, a - r);
	}
	function m(e, t) {
		return e.minX <= t.minX && e.minY <= t.minY && t.maxX <= e.maxX && t.maxY <= e.maxY;
	}
	function h(e, t) {
		return t.minX <= e.maxX && t.minY <= e.maxY && t.maxX >= e.minX && t.maxY >= e.minY;
	}
	function g(e) {
		return {
			children: e,
			height: 1,
			leaf: !0,
			minX: Infinity,
			minY: Infinity,
			maxX: -Infinity,
			maxY: -Infinity
		};
	}
	function _(e, t, r, i, a) {
		for (var o = [t, r], s; o.length;) r = o.pop(), t = o.pop(), r - t <= i || (s = t + Math.ceil((r - t) / i / 2) * i, n(e, s, t, r, a), o.push(t, s, s, r));
	}
	t.exports = r;
})), Ch = /* @__PURE__ */ e(((e, t) => {
	t.exports = {
		Events: Wd(),
		List: Bd(),
		Map: E(),
		ProcessQueue: Gd(),
		RTree: Sh(),
		Set: ch(),
		Size: Kl()
	};
})), wh = /* @__PURE__ */ e(((e, t) => {
	t.exports = {
		LINEAR: 0,
		NEAREST: 1
	};
})), Th = /* @__PURE__ */ e(((e, t) => {
	var n = o(), r = wh(), i = {
		CanvasTexture: vu(),
		DynamicTexture: yu(),
		Events: Io(),
		FilterMode: r,
		Frame: zn(),
		Parsers: nd(),
		Texture: _u(),
		TextureManager: rd(),
		TextureSource: gu()
	};
	i = n(!1, i, r), t.exports = i;
})), Eh = /* @__PURE__ */ e(((e, t) => {
	var n = c(), r = V();
	t.exports = new n({
		initialize: function(e) {
			this.delay = 0, this.repeat = 0, this.repeatCount = 0, this.loop = !1, this.callback, this.callbackScope, this.args, this.timeScale = 1, this.startAt = 0, this.elapsed = 0, this.paused = !1, this.hasDispatched = !1, this.reset(e);
		},
		reset: function(e) {
			if (this.delay = r(e, "delay", 0), this.repeat = r(e, "repeat", 0), this.loop = r(e, "loop", !1), this.callback = r(e, "callback", void 0), this.callbackScope = r(e, "callbackScope", this), this.args = r(e, "args", []), this.timeScale = r(e, "timeScale", 1), this.startAt = r(e, "startAt", 0), this.paused = r(e, "paused", !1), this.elapsed = this.startAt, this.hasDispatched = !1, this.repeatCount = this.repeat === -1 || this.loop ? 999999999999 : this.repeat, this.delay <= 0 && this.repeatCount > 0) throw Error("TimerEvent infinite loop created via zero delay");
			return this;
		},
		getProgress: function() {
			return this.elapsed / this.delay;
		},
		getOverallProgress: function() {
			if (this.repeat > 0) {
				var e = this.delay + this.delay * this.repeat;
				return (this.elapsed + this.delay * (this.repeat - this.repeatCount)) / e;
			}
			return this.getProgress();
		},
		getRepeatCount: function() {
			return this.repeatCount;
		},
		getElapsed: function() {
			return this.elapsed;
		},
		getElapsedSeconds: function() {
			return this.elapsed * .001;
		},
		getRemaining: function() {
			return this.delay - this.elapsed;
		},
		getRemainingSeconds: function() {
			return this.getRemaining() * .001;
		},
		getOverallRemaining: function() {
			return this.delay * (1 + this.repeatCount) - this.elapsed;
		},
		getOverallRemainingSeconds: function() {
			return this.getOverallRemaining() * .001;
		},
		remove: function(e) {
			e === void 0 && (e = !1), this.elapsed = this.delay, this.hasDispatched = !e, this.repeatCount = 0;
		},
		destroy: function() {
			this.callback = void 0, this.callbackScope = void 0, this.args = [];
		}
	});
})), Dh = /* @__PURE__ */ e(((e, t) => {
	var n = c(), r = q(), i = J(), a = Eh(), o = nt(), s = new n({
		initialize: function(e) {
			this.scene = e, this.systems = e.sys, this.now = 0, this.startTime = 0, this.timeScale = 1, this.paused = !1, this._active = [], this._pendingInsertion = [], this._pendingRemoval = [], e.sys.events.once(i.BOOT, this.boot, this), e.sys.events.on(i.START, this.start, this);
		},
		boot: function() {
			this.now = this.systems.game.loop.time, this.systems.events.once(i.DESTROY, this.destroy, this);
		},
		start: function() {
			this.startTime = this.systems.game.loop.time;
			var e = this.systems.events;
			e.on(i.PRE_UPDATE, this.preUpdate, this), e.on(i.UPDATE, this.update, this), e.once(i.SHUTDOWN, this.shutdown, this);
		},
		addEvent: function(e) {
			var t;
			if (e instanceof a) {
				if (t = e, this.removeEvent(t), t.elapsed = t.startAt, t.hasDispatched = !1, t.repeatCount = t.repeat === -1 || t.loop ? 999999999999 : t.repeat, t.delay <= 0 && t.repeatCount > 0) throw Error("TimerEvent infinite loop created via zero delay");
			} else t = new a(e);
			return this._pendingInsertion.push(t), t;
		},
		delayedCall: function(e, t, n, r) {
			return this.addEvent({
				delay: e,
				callback: t,
				args: n,
				callbackScope: r
			});
		},
		clearPendingEvents: function() {
			return this._pendingInsertion = [], this;
		},
		removeEvent: function(e) {
			Array.isArray(e) || (e = [e]);
			for (var t = 0; t < e.length; t++) {
				var n = e[t];
				o(this._pendingRemoval, n), o(this._pendingInsertion, n), o(this._active, n);
			}
			return this;
		},
		removeAllEvents: function() {
			return this._pendingRemoval = this._pendingRemoval.concat(this._active), this;
		},
		preUpdate: function() {
			var e = this._pendingRemoval.length, t = this._pendingInsertion.length;
			if (e !== 0 || t !== 0) {
				for (var n = 0, r; n < e; n++) {
					r = this._pendingRemoval[n];
					var i = this._active.indexOf(r);
					i > -1 && this._active.splice(i, 1), r.destroy();
				}
				for (n = 0; n < t; n++) r = this._pendingInsertion[n], this._active.push(r);
				this._pendingRemoval.length = 0, this._pendingInsertion.length = 0;
			}
		},
		update: function(e, t) {
			if (this.now = e, !this.paused) {
				t *= this.timeScale;
				for (var n = 0; n < this._active.length; n++) {
					var r = this._active[n];
					if (!r.paused && (r.elapsed += t * r.timeScale, r.elapsed >= r.delay)) {
						var i = r.elapsed - r.delay;
						if (r.elapsed = r.delay, !r.hasDispatched && r.callback && (r.hasDispatched = !0, r.callback.apply(r.callbackScope, r.args)), r.repeatCount > 0) {
							if (r.repeatCount--, i >= r.delay) for (; i >= r.delay && r.repeatCount > 0;) r.callback && r.callback.apply(r.callbackScope, r.args), i -= r.delay, r.repeatCount--;
							r.elapsed = i, r.hasDispatched = !1;
						} else r.hasDispatched && this._pendingRemoval.push(r);
					}
				}
			}
		},
		shutdown: function() {
			for (var e = 0; e < this._pendingInsertion.length; e++) this._pendingInsertion[e].destroy();
			for (e = 0; e < this._active.length; e++) this._active[e].destroy();
			for (e = 0; e < this._pendingRemoval.length; e++) this._pendingRemoval[e].destroy();
			this._active.length = 0, this._pendingRemoval.length = 0, this._pendingInsertion.length = 0;
			var t = this.systems.events;
			t.off(i.PRE_UPDATE, this.preUpdate, this), t.off(i.UPDATE, this.update, this), t.off(i.SHUTDOWN, this.shutdown, this);
		},
		destroy: function() {
			this.shutdown(), this.scene.sys.events.off(i.START, this.start, this), this.scene = null, this.systems = null;
		}
	});
	r.register("Clock", s, "time"), t.exports = s;
})), Oh = /* @__PURE__ */ e(((e, t) => {
	t.exports = "complete";
})), kh = /* @__PURE__ */ e(((e, t) => {
	t.exports = { COMPLETE: Oh() };
})), Ah = /* @__PURE__ */ e(((e, t) => {
	var n = c(), r = D(), i = Y(), a = V(), o = J(), s = kh(), l = new n({
		Extends: r,
		initialize: function(e, t) {
			r.call(this), this.scene = e, this.systems = e.sys, this.elapsed = 0, this.timeScale = 1, this.paused = !0, this.complete = !1, this.totalComplete = 0, this.loop = 0, this.iteration = 0, this.events = [];
			var n = this.systems.events;
			n.on(o.PRE_UPDATE, this.preUpdate, this), n.on(o.UPDATE, this.update, this), n.once(o.SHUTDOWN, this.destroy, this), t && this.add(t);
		},
		preUpdate: function(e, t) {
			this.paused || (this.elapsed += t * this.timeScale);
		},
		update: function() {
			if (!(this.paused || this.complete)) {
				var e, t = this.events, n = !1, r = this.systems, i;
				for (e = 0; e < t.length; e++) {
					var a = t[e];
					if (!a.complete && a.time <= this.elapsed) {
						if (a.complete = !0, this.totalComplete++, i = a.target ? a.target : this, a.if && !a.if.call(i, a)) continue;
						if (a.once && (n = !0), a.set && a.target) for (var o in a.set) a.target[o] = a.set[o];
						this.iteration && a.repeat++, a.loop && a.repeat && a.loop.call(i), a.tween && (a.tweenInstance = r.tweens.add(a.tween)), a.sound && (typeof a.sound == "string" ? r.sound.play(a.sound) : r.sound.play(a.sound.key, a.sound.config)), a.event && this.emit(a.event, i), a.run && a.run.call(i), a.stop && this.stop();
					}
				}
				if (n) for (e = 0; e < t.length; e++) t[e].complete && t[e].once && (t.splice(e, 1), e--);
				this.totalComplete >= t.length && (this.loop !== 0 && (this.loop === -1 || this.loop > this.iteration) ? (this.iteration++, this.reset(!0)) : this.complete = !0), this.complete && this.emit(s.COMPLETE, this);
			}
		},
		play: function(e) {
			return e === void 0 && (e = !0), this.paused = !1, this.complete = !1, this.totalComplete = 0, e && this.reset(), this;
		},
		pause: function() {
			this.paused = !0;
			for (var e = this.events, t = 0; t < e.length; t++) {
				var n = e[t];
				n.tweenInstance && (n.tweenInstance.paused = !0);
			}
			return this;
		},
		repeat: function(e) {
			return (e === void 0 || e === !0) && (e = -1), e === !1 && (e = 0), this.loop = e, this;
		},
		resume: function() {
			this.paused = !1;
			for (var e = this.events, t = 0; t < e.length; t++) {
				var n = e[t];
				n.tweenInstance && (n.tweenInstance.paused = !1);
			}
			return this;
		},
		stop: function() {
			return this.paused = !0, this.complete = !0, this;
		},
		reset: function(e) {
			e === void 0 && (e = !1), this.elapsed = 0, e || (this.iteration = 0);
			for (var t = this.events, n = 0; n < t.length; n++) {
				var r = t[n];
				r.complete = !1, e || (r.repeat = 0), r.tweenInstance && r.tweenInstance.stop();
			}
			return this.play(!1);
		},
		add: function(e) {
			Array.isArray(e) || (e = [e]);
			var t = this.events, n = 0;
			t.length > 0 && (n = t[t.length - 1].time);
			for (var r = 0; r < e.length; r++) {
				var i = e[r], o = a(i, "at", 0), s = a(i, "in", null);
				s !== null && (o = this.elapsed + s);
				var c = a(i, "from", null);
				c !== null && (o = n + c), t.push({
					complete: !1,
					time: o,
					repeat: 0,
					if: a(i, "if", null),
					run: a(i, "run", null),
					loop: a(i, "loop", null),
					event: a(i, "event", null),
					target: a(i, "target", null),
					set: a(i, "set", null),
					tween: a(i, "tween", null),
					sound: a(i, "sound", null),
					once: a(i, "once", !1),
					stop: a(i, "stop", !1)
				}), n = o;
			}
			return this.complete = !1, this;
		},
		clear: function() {
			for (var e = this.events, t = 0; t < e.length; t++) {
				var n = e[t];
				n.tweenInstance && n.tweenInstance.stop();
			}
			return e = [], this.elapsed = 0, this.paused = !0, this;
		},
		isPlaying: function() {
			return !this.paused && !this.complete;
		},
		getProgress: function() {
			return Math.min(this.totalComplete, this.events.length) / this.events.length;
		},
		destroy: function() {
			var e = this.systems.events;
			e.off(o.PRE_UPDATE, this.preUpdate, this), e.off(o.UPDATE, this.update, this), e.off(o.SHUTDOWN, this.destroy, this), this.clear(), this.scene = null, this.systems = null;
		}
	});
	i.register("timeline", function(e) {
		return new l(this.scene, e);
	}), t.exports = l;
})), jh = /* @__PURE__ */ e(((e, t) => {
	t.exports = {
		Clock: Dh(),
		Events: kh(),
		Timeline: Ah(),
		TimerEvent: Eh()
	};
})), Mh = /* @__PURE__ */ e(((e, t) => {
	t.exports = function(e, t, n) {
		return e.hasOwnProperty(t) ? typeof e[t] == "function" ? function(n, r, i, a, o, s) {
			return e[t](n, r, i, a, o, s);
		} : function() {
			return e[t];
		} : typeof n == "function" ? n : function() {
			return n;
		};
	};
})), Nh = /* @__PURE__ */ e(((e, t) => {
	t.exports = /* @__PURE__ */ "callbackScope.completeDelay.delay.duration.ease.easeParams.flipX.flipY.hold.interpolation.loop.loopDelay.onActive.onActiveParams.onComplete.onCompleteParams.onLoop.onLoopParams.onPause.onPauseParams.onRepeat.onRepeatParams.onResume.onResumeParams.onStart.onStartParams.onStop.onStopParams.onUpdate.onUpdateParams.onYoyo.onYoyoParams.paused.persist.props.repeat.repeatDelay.targets.yoyo".split(".");
})), Ph = /* @__PURE__ */ e(((e, t) => {
	var n = Nh();
	t.exports = function(e) {
		var t, r = [];
		if (e.hasOwnProperty("props")) for (t in e.props) t.substring(0, 1) !== "_" && r.push({
			key: t,
			value: e.props[t]
		});
		else for (t in e) n.indexOf(t) === -1 && t.substring(0, 1) !== "_" && r.push({
			key: t,
			value: e[t]
		});
		return r;
	};
})), Fh = /* @__PURE__ */ e(((e, t) => {
	var n = C();
	t.exports = function(e) {
		var t = n(e, "targets", null);
		return t === null || (typeof t == "function" && (t = t.call()), Array.isArray(t) || (t = [t])), t;
	};
})), Ih = /* @__PURE__ */ e(((e, t) => {
	var n = se(), r = Yi();
	function i(e) {
		return !!e.getActive && typeof e.getActive == "function";
	}
	function a(e) {
		return !!e.getStart && typeof e.getStart == "function";
	}
	function o(e) {
		return !!e.getEnd && typeof e.getEnd == "function";
	}
	function s(e) {
		return a(e) || o(e) || i(e);
	}
	var c = function(e, t) {
		var l, u = function(e, t, n) {
			return n;
		}, d = function(e, t, n) {
			return n;
		}, f = null, p = typeof t;
		if (p === "number") u = function() {
			return t;
		};
		else if (Array.isArray(t)) d = function() {
			return t[0];
		}, u = function() {
			return t[t.length - 1];
		};
		else if (p === "string") {
			var m = t.toLowerCase(), h = m.substring(0, 6) === "random", g = m.substring(0, 3) === "int";
			if (h || g) {
				var _ = m.indexOf("("), v = m.indexOf(")"), y = m.indexOf(",");
				if (_ && v && y) {
					var b = parseFloat(m.substring(_ + 1, y)), x = parseFloat(m.substring(y + 1, v));
					u = h ? function() {
						return r(b, x);
					} : function() {
						return n(b, x);
					};
				} else throw Error("invalid random() format");
			} else {
				m = m[0];
				var S = parseFloat(t.substr(2));
				switch (m) {
					case "+":
						u = function(e, t, n) {
							return n + S;
						};
						break;
					case "-":
						u = function(e, t, n) {
							return n - S;
						};
						break;
					case "*":
						u = function(e, t, n) {
							return n * S;
						};
						break;
					case "/":
						u = function(e, t, n) {
							return n / S;
						};
						break;
					default: u = function() {
						return parseFloat(t);
					};
				}
			}
		} else if (p === "function") u = t;
		else if (p === "object") {
			if (s(t)) i(t) && (f = t.getActive), o(t) && (u = t.getEnd), a(t) && (d = t.getStart);
			else if (t.hasOwnProperty("value")) l = c(e, t.value);
			else {
				var C = t.hasOwnProperty("to"), w = t.hasOwnProperty("from"), T = t.hasOwnProperty("start");
				if (C && (w || T)) {
					if (l = c(e, t.to), T) {
						var E = c(e, t.start);
						l.getActive = E.getEnd;
					}
					if (w) {
						var D = c(e, t.from);
						l.getStart = D.getEnd;
					}
				}
			}
		}
		return l ||= {
			getActive: f,
			getEnd: u,
			getStart: d
		}, l;
	};
	t.exports = c;
})), Lh = /* @__PURE__ */ e(((e, t) => {
	t.exports = "active";
})), Rh = /* @__PURE__ */ e(((e, t) => {
	t.exports = "complete";
})), zh = /* @__PURE__ */ e(((e, t) => {
	t.exports = "loop";
})), Bh = /* @__PURE__ */ e(((e, t) => {
	t.exports = "pause";
})), Vh = /* @__PURE__ */ e(((e, t) => {
	t.exports = "resume";
})), Hh = /* @__PURE__ */ e(((e, t) => {
	t.exports = "repeat";
})), Uh = /* @__PURE__ */ e(((e, t) => {
	t.exports = "start";
})), Wh = /* @__PURE__ */ e(((e, t) => {
	t.exports = "stop";
})), Gh = /* @__PURE__ */ e(((e, t) => {
	t.exports = "update";
})), Kh = /* @__PURE__ */ e(((e, t) => {
	t.exports = "yoyo";
})), qh = /* @__PURE__ */ e(((e, t) => {
	t.exports = {
		TWEEN_ACTIVE: Lh(),
		TWEEN_COMPLETE: Rh(),
		TWEEN_LOOP: zh(),
		TWEEN_PAUSE: Bh(),
		TWEEN_RESUME: Vh(),
		TWEEN_REPEAT: Hh(),
		TWEEN_START: Uh(),
		TWEEN_STOP: Wh(),
		TWEEN_UPDATE: Gh(),
		TWEEN_YOYO: Kh()
	};
})), Jh = /* @__PURE__ */ e(((e, t) => {
	var n = c(), r = D(), i = qh(), a = Mn(), o = new n({
		Extends: r,
		initialize: function(e) {
			r.call(this), this.parent = e, this.data = [], this.totalData = 0, this.startDelay = 0, this.hasStarted = !1, this.timeScale = 1, this.loop = 0, this.loopDelay = 0, this.loopCounter = 0, this.completeDelay = 0, this.countdown = 0, this.state = a.PENDING, this.paused = !1, this.callbacks = {
				onActive: null,
				onComplete: null,
				onLoop: null,
				onPause: null,
				onRepeat: null,
				onResume: null,
				onStart: null,
				onStop: null,
				onUpdate: null,
				onYoyo: null
			}, this.callbackScope, this.persist = !1;
		},
		setTimeScale: function(e) {
			return this.timeScale = e, this;
		},
		getTimeScale: function() {
			return this.timeScale;
		},
		isPlaying: function() {
			return !this.paused && this.isActive();
		},
		isPaused: function() {
			return this.paused;
		},
		pause: function() {
			return this.paused || (this.paused = !0, this.dispatchEvent(i.TWEEN_PAUSE, "onPause")), this;
		},
		resume: function() {
			return this.paused && (this.paused = !1, this.dispatchEvent(i.TWEEN_RESUME, "onResume")), this;
		},
		makeActive: function() {
			this.parent.makeActive(this), this.dispatchEvent(i.TWEEN_ACTIVE, "onActive");
		},
		onCompleteHandler: function() {
			this.setPendingRemoveState(), this.dispatchEvent(i.TWEEN_COMPLETE, "onComplete");
		},
		complete: function(e) {
			return e === void 0 && (e = 0), e ? (this.setCompleteDelayState(), this.countdown = e) : this.onCompleteHandler(), this;
		},
		completeAfterLoop: function(e) {
			return e === void 0 && (e = 0), this.loopCounter > e && (this.loopCounter = e), this;
		},
		remove: function() {
			return this.parent && this.parent.remove(this), this;
		},
		stop: function() {
			return this.parent && !this.isRemoved() && !this.isPendingRemove() && !this.isDestroyed() && (this.dispatchEvent(i.TWEEN_STOP, "onStop"), this.setPendingRemoveState()), this;
		},
		updateLoopCountdown: function(e) {
			this.countdown -= e, this.countdown <= 0 && (this.setActiveState(), this.dispatchEvent(i.TWEEN_LOOP, "onLoop"));
		},
		updateStartCountdown: function(e) {
			return this.countdown -= e, this.countdown <= 0 && (this.hasStarted = !0, this.setActiveState(), this.dispatchEvent(i.TWEEN_START, "onStart"), e = 0), e;
		},
		updateCompleteDelay: function(e) {
			this.countdown -= e, this.countdown <= 0 && this.onCompleteHandler();
		},
		setCallback: function(e, t, n) {
			return n === void 0 && (n = []), this.callbacks.hasOwnProperty(e) && (this.callbacks[e] = {
				func: t,
				params: n
			}), this;
		},
		setPendingState: function() {
			this.state = a.PENDING;
		},
		setActiveState: function() {
			this.state = a.ACTIVE, this.hasStarted = !1;
		},
		setLoopDelayState: function() {
			this.state = a.LOOP_DELAY;
		},
		setCompleteDelayState: function() {
			this.state = a.COMPLETE_DELAY;
		},
		setStartDelayState: function() {
			this.state = a.START_DELAY, this.countdown = this.startDelay, this.hasStarted = !1;
		},
		setPendingRemoveState: function() {
			this.state = a.PENDING_REMOVE;
		},
		setRemovedState: function() {
			this.state = a.REMOVED;
		},
		setFinishedState: function() {
			this.state = a.FINISHED;
		},
		setDestroyedState: function() {
			this.state = a.DESTROYED;
		},
		isPending: function() {
			return this.state === a.PENDING;
		},
		isActive: function() {
			return this.state === a.ACTIVE;
		},
		isLoopDelayed: function() {
			return this.state === a.LOOP_DELAY;
		},
		isCompleteDelayed: function() {
			return this.state === a.COMPLETE_DELAY;
		},
		isStartDelayed: function() {
			return this.state === a.START_DELAY;
		},
		isPendingRemove: function() {
			return this.state === a.PENDING_REMOVE;
		},
		isRemoved: function() {
			return this.state === a.REMOVED;
		},
		isFinished: function() {
			return this.state === a.FINISHED;
		},
		isDestroyed: function() {
			return this.state === a.DESTROYED;
		},
		destroy: function() {
			this.data && this.data.forEach(function(e) {
				e.destroy();
			}), this.removeAllListeners(), this.callbacks = null, this.data = null, this.parent = null, this.setDestroyedState();
		}
	});
	o.TYPES = [
		"onActive",
		"onComplete",
		"onLoop",
		"onPause",
		"onRepeat",
		"onResume",
		"onStart",
		"onStop",
		"onUpdate",
		"onYoyo"
	], t.exports = o;
})), Yh = /* @__PURE__ */ e(((e, t) => {
	t.exports = {
		targets: null,
		delay: 0,
		duration: 1e3,
		ease: "Power0",
		easeParams: null,
		hold: 0,
		repeat: 0,
		repeatDelay: 0,
		yoyo: !1,
		flipX: !1,
		flipY: !1,
		persist: !1,
		interpolation: null
	};
})), Xh = /* @__PURE__ */ e(((e, t) => {
	var n = c(), r = qh(), i = Mn();
	t.exports = new n({
		initialize: function(e, t, n, r, i, a, o, s, c, l) {
			this.tween = e, this.targetIndex = t, this.duration = r <= 0 ? .01 : r, this.totalDuration = 0, this.delay = 0, this.getDelay = n, this.yoyo = i, this.hold = a, this.repeat = o, this.repeatDelay = s, this.repeatCounter = 0, this.flipX = c, this.flipY = l, this.progress = 0, this.elapsed = 0, this.state = 0, this.isCountdown = !1;
		},
		getTarget: function() {
			return this.tween.targets[this.targetIndex];
		},
		setTargetValue: function(e) {
			e === void 0 && (e = this.current), this.tween.targets[this.targetIndex][this.key] = e;
		},
		setCreatedState: function() {
			this.state = i.CREATED, this.isCountdown = !1;
		},
		setDelayState: function() {
			this.state = i.DELAY, this.isCountdown = !0;
		},
		setPendingRenderState: function() {
			this.state = i.PENDING_RENDER, this.isCountdown = !1;
		},
		setPlayingForwardState: function() {
			this.state = i.PLAYING_FORWARD, this.isCountdown = !1;
		},
		setPlayingBackwardState: function() {
			this.state = i.PLAYING_BACKWARD, this.isCountdown = !1;
		},
		setHoldState: function() {
			this.state = i.HOLD_DELAY, this.isCountdown = !0;
		},
		setRepeatState: function() {
			this.state = i.REPEAT_DELAY, this.isCountdown = !0;
		},
		setCompleteState: function() {
			this.state = i.COMPLETE, this.isCountdown = !1;
		},
		isCreated: function() {
			return this.state === i.CREATED;
		},
		isDelayed: function() {
			return this.state === i.DELAY;
		},
		isPendingRender: function() {
			return this.state === i.PENDING_RENDER;
		},
		isPlayingForward: function() {
			return this.state === i.PLAYING_FORWARD;
		},
		isPlayingBackward: function() {
			return this.state === i.PLAYING_BACKWARD;
		},
		isHolding: function() {
			return this.state === i.HOLD_DELAY;
		},
		isRepeating: function() {
			return this.state === i.REPEAT_DELAY;
		},
		isComplete: function() {
			return this.state === i.COMPLETE;
		},
		setStateFromEnd: function(e) {
			this.yoyo ? this.onRepeat(e, !0, !0) : this.repeatCounter > 0 ? this.onRepeat(e, !0, !1) : this.setCompleteState();
		},
		setStateFromStart: function(e) {
			this.repeatCounter > 0 ? this.onRepeat(e, !1) : this.setCompleteState();
		},
		reset: function() {
			var e = this.tween, t = e.totalTargets, n = this.targetIndex, r = e.targets[n], a = this.key;
			this.progress = 0, this.elapsed = 0, this.delay = this.getDelay(r, a, 0, n, t, e), this.repeatCounter = this.repeat === -1 ? i.MAX : this.repeat, this.setPendingRenderState();
			var o = this.duration + this.hold;
			this.yoyo && (o += this.duration);
			var s = o + this.repeatDelay;
			this.totalDuration = this.delay + o, this.repeat === -1 ? (this.totalDuration += s * i.MAX, e.isInfinite = !0) : this.repeat > 0 && (this.totalDuration += s * this.repeat), this.totalDuration > e.duration && (e.duration = this.totalDuration), this.delay < e.startDelay && (e.startDelay = this.delay), this.delay > 0 && (this.elapsed = this.delay, this.setDelayState());
		},
		onRepeat: function(e, t, n) {
			var i = this.tween, a = i.totalTargets, o = this.targetIndex, s = i.targets[o], c = this.key, l = c !== "texture";
			this.elapsed = e, this.progress = e / this.duration, this.flipX && s.toggleFlipX(), this.flipY && s.toggleFlipY(), l && (t || n) && (this.start = this.getStartValue(s, c, this.start, o, a, i)), n ? (this.setPlayingBackwardState(), this.dispatchEvent(r.TWEEN_YOYO, "onYoyo")) : (this.repeatCounter--, l && (this.end = this.getEndValue(s, c, this.start, o, a, i)), this.repeatDelay > 0 ? (this.elapsed = this.repeatDelay - e, l && (this.current = this.start, s[c] = this.current), this.setRepeatState()) : (this.setPlayingForwardState(), this.dispatchEvent(r.TWEEN_REPEAT, "onRepeat")));
		},
		destroy: function() {
			this.tween = null, this.getDelay = null, this.setCompleteState();
		}
	});
})), Zh = /* @__PURE__ */ e(((e, t) => {
	var n = Xh(), r = s(), i = c(), a = qh();
	t.exports = new i({
		Extends: n,
		initialize: function(e, t, r, i, a, o, s, c, l, u, d, f, p, m, h, g, _) {
			n.call(this, e, t, c, l, u, d, f, p, m, h), this.key = r, this.getActiveValue = o, this.getEndValue = i, this.getStartValue = a, this.ease = s, this.start = 0, this.previous = 0, this.current = 0, this.end = 0, this.interpolation = g, this.interpolationData = _;
		},
		reset: function(e) {
			n.prototype.reset.call(this);
			var t = this.tween.targets[this.targetIndex], r = this.key;
			e && (t[r] = this.start), this.start = 0, this.previous = 0, this.current = 0, this.end = 0, this.getActiveValue && (t[r] = this.getActiveValue(t, r, 0));
		},
		update: function(e) {
			var t = this.tween, n = t.totalTargets, i = this.targetIndex, o = t.targets[i], s = this.key;
			if (!o) return this.setCompleteState(), !1;
			if (this.isCountdown && (this.elapsed -= e, this.elapsed <= 0 && (this.elapsed = 0, e = 0, this.isDelayed() ? this.setPendingRenderState() : this.isRepeating() ? (this.setPlayingForwardState(), this.dispatchEvent(a.TWEEN_REPEAT, "onRepeat")) : this.isHolding() && this.setStateFromEnd(0))), this.isPendingRender()) return this.start = this.getStartValue(o, s, o[s], i, n, t), this.end = this.getEndValue(o, s, this.start, i, n, t), this.current = this.start, o[s] = this.start, this.setPlayingForwardState(), !0;
			var c = this.isPlayingForward(), l = this.isPlayingBackward();
			if (c || l) {
				var u = this.elapsed, d = this.duration, f = 0, p = !1;
				u += e, u >= d ? (f = u - d, u = d, p = !0) : u < 0 && (u = 0);
				var m = r(u / d, 0, 1);
				this.elapsed = u, this.progress = m, this.previous = this.current, c || (m = 1 - m);
				var h = this.ease(m);
				this.current = this.interpolation ? this.interpolation(this.interpolationData, h) : this.start + (this.end - this.start) * h, o[s] = this.current, p && (c ? (t.isNumberTween && (this.current = this.end, o[s] = this.current), this.hold > 0 ? (this.elapsed = this.hold, this.setHoldState()) : this.setStateFromEnd(f)) : (t.isNumberTween && (this.current = this.start, o[s] = this.current), this.setStateFromStart(f))), this.dispatchEvent(a.TWEEN_UPDATE, "onUpdate");
			}
			return !this.isComplete();
		},
		dispatchEvent: function(e, t) {
			var n = this.tween;
			if (!n.isSeeking) {
				var r = n.targets[this.targetIndex], i = this.key, a = this.current, o = this.previous;
				n.emit(e, n, i, r, a, o);
				var s = n.callbacks[t];
				s && s.func.apply(n.callbackScope, [
					n,
					r,
					i,
					a,
					o
				].concat(s.params));
			}
		},
		destroy: function() {
			n.prototype.destroy.call(this), this.getActiveValue = null, this.getEndValue = null, this.getStartValue = null, this.ease = null;
		}
	});
})), Qh = /* @__PURE__ */ e(((e, t) => {
	var n = Xh(), r = s(), i = c(), a = qh();
	t.exports = new i({
		Extends: n,
		initialize: function(e, t, r, i, a, o, s, c, l, u, d) {
			n.call(this, e, t, a, o, !1, s, c, l, u, d), this.key = "texture", this.startTexture = null, this.endTexture = r, this.startFrame = null, this.endFrame = i, this.yoyo = c !== 0;
		},
		reset: function(e) {
			n.prototype.reset.call(this);
			var t = this.tween.targets[this.targetIndex];
			this.startTexture || (this.startTexture = t.texture.key, this.startFrame = t.frame.name), e && t.setTexture(this.startTexture, this.startFrame);
		},
		update: function(e) {
			var t = this.tween, n = this.targetIndex, i = t.targets[n];
			if (!i) return this.setCompleteState(), !1;
			if (this.isCountdown && (this.elapsed -= e, this.elapsed <= 0 && (this.elapsed = 0, e = 0, this.isDelayed() ? this.setPendingRenderState() : this.isRepeating() ? (this.setPlayingForwardState(), this.dispatchEvent(a.TWEEN_REPEAT, "onRepeat")) : this.isHolding() && this.setStateFromEnd(0))), this.isPendingRender()) return this.startTexture && i.setTexture(this.startTexture, this.startFrame), this.setPlayingForwardState(), !0;
			var o = this.isPlayingForward(), s = this.isPlayingBackward();
			if (o || s) {
				var c = this.elapsed, l = this.duration, u = 0, d = !1;
				c += e, c >= l ? (u = c - l, c = l, d = !0) : c < 0 && (c = 0);
				var f = r(c / l, 0, 1);
				this.elapsed = c, this.progress = f, d && (o ? (i.setTexture(this.endTexture, this.endFrame), this.hold > 0 ? (this.elapsed = this.hold, this.setHoldState()) : this.setStateFromEnd(u)) : (i.setTexture(this.startTexture, this.startFrame), this.setStateFromStart(u))), this.dispatchEvent(a.TWEEN_UPDATE, "onUpdate");
			}
			return !this.isComplete();
		},
		dispatchEvent: function(e, t) {
			var n = this.tween;
			if (!n.isSeeking) {
				var r = n.targets[this.targetIndex], i = this.key;
				n.emit(e, n, i, r);
				var a = n.callbacks[t];
				a && a.func.apply(n.callbackScope, [
					n,
					r,
					i
				].concat(a.params));
			}
		},
		destroy: function() {
			n.prototype.destroy.call(this), this.startTexture = null, this.endTexture = null, this.startFrame = null, this.endFrame = null;
		}
	});
})), $h = /* @__PURE__ */ e(((e, t) => {
	var n = Jh(), r = c(), i = qh(), a = Wl(), o = Y(), s = H(), l = Mn(), u = Zh(), d = Qh(), f = new r({
		Extends: n,
		initialize: function(e, t) {
			n.call(this, e), this.targets = t, this.totalTargets = t.length, this.isSeeking = !1, this.isInfinite = !1, this.elapsed = 0, this.totalElapsed = 0, this.duration = 0, this.progress = 0, this.totalDuration = 0, this.totalProgress = 0, this.isNumberTween = !1;
		},
		add: function(e, t, n, r, i, a, o, s, c, l, d, f, p, m, h, g) {
			var _ = new u(this, e, t, n, r, i, a, o, s, c, l, d, f, p, m, h, g);
			return this.totalData = this.data.push(_), _;
		},
		addFrame: function(e, t, n, r, i, a, o, s, c, l) {
			var u = new d(this, e, t, n, r, i, a, o, s, c, l);
			return this.totalData = this.data.push(u), u;
		},
		getValue: function(e) {
			e === void 0 && (e = 0);
			var t = null;
			return this.data && (t = this.data[e].current), t;
		},
		hasTarget: function(e) {
			return this.targets && this.targets.indexOf(e) !== -1;
		},
		updateTo: function(e, t, n) {
			if (n === void 0 && (n = !1), e !== "texture") for (var r = 0; r < this.totalData; r++) {
				var i = this.data[r];
				i.key === e && (i.isPlayingForward() || i.isPlayingBackward()) && (i.end = t, n && (i.start = i.current));
			}
			return this;
		},
		restart: function() {
			switch (this.state) {
				case l.REMOVED:
				case l.FINISHED:
					this.seek(), this.parent.makeActive(this);
					break;
				case l.PENDING:
				case l.PENDING_REMOVE:
					this.parent.reset(this);
					break;
				case l.DESTROYED:
					console.warn("Cannot restart destroyed Tween", this);
					break;
				default: this.seek();
			}
			return this.paused = !1, this.hasStarted = !1, this;
		},
		nextState: function() {
			if (this.loopCounter > 0) this.elapsed = 0, this.progress = 0, this.loopCounter--, this.initTweenData(!0), this.loopDelay > 0 ? (this.countdown = this.loopDelay, this.setLoopDelayState()) : (this.setActiveState(), this.dispatchEvent(i.TWEEN_LOOP, "onLoop"));
			else if (this.completeDelay > 0) this.countdown = this.completeDelay, this.setCompleteDelayState();
			else return this.onCompleteHandler(), !0;
			return !1;
		},
		onCompleteHandler: function() {
			this.progress = 1, this.totalProgress = 1, n.prototype.onCompleteHandler.call(this);
		},
		play: function() {
			return this.isDestroyed() ? (console.warn("Cannot play destroyed Tween", this), this) : ((this.isPendingRemove() || this.isFinished()) && this.seek(), this.paused = !1, this.setActiveState(), this);
		},
		seek: function(e, t, n) {
			if (e === void 0 && (e = 0), t === void 0 && (t = 16.6), n === void 0 && (n = !1), this.isDestroyed()) return console.warn("Cannot seek destroyed Tween", this), this;
			n || (this.isSeeking = !0), this.reset(!0), this.initTweenData(!0), this.setActiveState(), this.dispatchEvent(i.TWEEN_ACTIVE, "onActive");
			var r = this.paused;
			if (this.paused = !1, e > 0) {
				for (var a = Math.floor(e / t), o = e - a * t, s = 0; s < a; s++) this.update(t);
				o > 0 && this.update(o);
			}
			return this.paused = r, this.isSeeking = !1, this;
		},
		initTweenData: function(e) {
			e === void 0 && (e = !1), this.duration = 0, this.startDelay = s.MAX_SAFE_INTEGER;
			for (var t = this.data, n = 0; n < this.totalData; n++) t[n].reset(e);
			this.duration = Math.max(this.duration, .01);
			var r = this.duration, i = this.completeDelay, a = this.loopCounter, o = this.loopDelay;
			this.totalDuration = a > 0 ? r + i + (r + o) * a : r + i;
		},
		reset: function(e) {
			return e === void 0 && (e = !1), this.elapsed = 0, this.totalElapsed = 0, this.progress = 0, this.totalProgress = 0, this.loopCounter = this.loop, this.loop === -1 && (this.isInfinite = !0, this.loopCounter = l.MAX), e || (this.initTweenData(), this.setActiveState(), this.dispatchEvent(i.TWEEN_ACTIVE, "onActive")), this;
		},
		update: function(e) {
			if (this.isPendingRemove() || this.isDestroyed()) return !this.persist || (this.setFinishedState(), !1);
			if (this.paused || this.isFinished()) return !1;
			if (e *= this.timeScale * this.parent.timeScale, this.isLoopDelayed()) return this.updateLoopCountdown(e), !1;
			if (this.isCompleteDelayed()) return this.updateCompleteDelay(e), !1;
			this.hasStarted || (this.startDelay -= e, this.startDelay <= 0 && (this.hasStarted = !0, this.dispatchEvent(i.TWEEN_START, "onStart"), e = 0));
			var t = !1;
			if (this.isActive()) for (var n = this.data, r = 0; r < this.totalData; r++) n[r].update(e) && (t = !0);
			this.elapsed += e, this.progress = Math.min(this.elapsed / this.duration, 1), this.totalElapsed += e, this.totalProgress = Math.min(this.totalElapsed / this.totalDuration, 1), t || this.nextState();
			var a = this.isPendingRemove();
			return a && this.persist && (this.setFinishedState(), a = !1), a;
		},
		forward: function(e) {
			return this.update(e), this;
		},
		rewind: function(e) {
			return this.update(-e), this;
		},
		dispatchEvent: function(e, t) {
			if (!this.isSeeking) {
				if (this.emit(e, this, this.targets), !this.callbacks) return;
				var n = this.callbacks[t];
				n && n.func.apply(this.callbackScope, [this, this.targets].concat(n.params));
			}
		},
		destroy: function() {
			n.prototype.destroy.call(this), this.targets = null;
		}
	});
	o.register("tween", function(e) {
		return this.scene.sys.tweens.add(e);
	}), a.register("tween", function(e) {
		return this.scene.sys.tweens.create(e);
	}), t.exports = f;
})), eg = /* @__PURE__ */ e(((e, t) => {
	var n = Jh(), r = Yh(), i = qd(), a = jn(), o = np(), s = V(), c = Mh(), l = C(), u = Ih(), d = wp(), f = $h();
	t.exports = function(e, t, p) {
		if (t instanceof f) return t.parent = e, t;
		p = p === void 0 ? r : d(r, p);
		var m = s(t, "from", 0), h = s(t, "to", 1), g = [{ value: m }], _ = s(t, "delay", p.delay), v = s(t, "easeParams", p.easeParams), y = s(t, "ease", p.ease), b = u("value", h), x = new f(e, g), S = x.add(0, "value", b.getEnd, b.getStart, b.getActive, o(s(t, "ease", y), s(t, "easeParams", v)), c(t, "delay", _), s(t, "duration", p.duration), a(t, "yoyo", p.yoyo), s(t, "hold", p.hold), s(t, "repeat", p.repeat), s(t, "repeatDelay", p.repeatDelay), !1, !1);
		S.start = m, S.current = m, x.completeDelay = i(t, "completeDelay", 0), x.loop = Math.round(i(t, "loop", 0)), x.loopDelay = Math.round(i(t, "loopDelay", 0)), x.paused = a(t, "paused", !1), x.persist = a(t, "persist", !1), x.isNumberTween = !0, x.callbackScope = l(t, "callbackScope", x);
		for (var C = n.TYPES, w = 0; w < C.length; w++) {
			var T = C[w], E = l(t, T, !1);
			if (E) {
				var D = l(t, T + "Params", []);
				x.setCallback(T, E, D);
			}
		}
		return x;
	};
})), tg = /* @__PURE__ */ e(((e, t) => {
	var n = np(), r = C(), i = H();
	t.exports = function(e, t) {
		t === void 0 && (t = {});
		var a, o = r(t, "start", 0), s = r(t, "ease", null), c = r(t, "grid", null), l = r(t, "from", 0), u = l === "first", d = l === "center", f = l === "last", p = typeof l == "number", m = Array.isArray(e), h = parseFloat(m ? e[0] : e), g = m ? parseFloat(e[1]) : 0, _ = Math.max(h, g);
		if (m && (o += h), c) {
			var v = c[0], y = c[1], b = 0, x = 0, S = 0, C = 0, w = [];
			f ? (b = v - 1, x = y - 1) : p ? (b = l % v, x = Math.floor(l / v)) : d && (b = (v - 1) / 2, x = (y - 1) / 2);
			for (var T = i.MIN_SAFE_INTEGER, E = 0; E < y; E++) {
				w[E] = [];
				for (var D = 0; D < v; D++) {
					S = b - D, C = x - E;
					var O = Math.sqrt(S * S + C * C);
					O > T && (T = O), w[E][D] = O;
				}
			}
		}
		var k = s ? n(s) : null;
		return a = c ? function(e, t, n, r) {
			var i = 0, a = r % v, s = Math.floor(r / v);
			a >= 0 && a < v && s >= 0 && s < y && (i = w[s][a]);
			var c;
			if (m) {
				var l = g - h;
				c = k ? i / T * l * k(i / T) : i / T * l;
			} else c = k ? i * h * k(i / T) : i * h;
			return c + o;
		} : function(e, t, n, r, i) {
			i--;
			var a;
			u ? a = r : d ? a = Math.abs(i / 2 - r) : f ? a = i - r : p && (a = Math.abs(l - r));
			var s;
			if (m) {
				var c = d ? (g - h) / i * (a * 2) : (g - h) / i * a;
				s = k ? c * k(a / i) : c;
			} else s = k ? i * _ * k(a / i) : a * h;
			return s + o;
		}, a;
	};
})), ng = /* @__PURE__ */ e(((e, t) => {
	var n = Jh(), r = Yh(), i = qd(), a = jn(), o = np(), s = V(), c = rp(), l = Mh(), u = Ph(), d = Fh(), f = C(), p = Ih(), m = wp(), h = $h();
	t.exports = function(e, t, g) {
		if (t instanceof h) return t.parent = e, t;
		g = g === void 0 ? r : m(r, g);
		var _ = d(t);
		!_ && g.targets && (_ = g.targets);
		for (var v = u(t), y = s(t, "delay", g.delay), b = s(t, "duration", g.duration), x = s(t, "easeParams", g.easeParams), S = s(t, "ease", g.ease), C = s(t, "hold", g.hold), w = s(t, "repeat", g.repeat), T = s(t, "repeatDelay", g.repeatDelay), E = a(t, "yoyo", g.yoyo), D = a(t, "flipX", g.flipX), O = a(t, "flipY", g.flipY), k = s(t, "interpolation", g.interpolation), A = function(e, t, n, r) {
			if (n === "texture") {
				var i = r, u = void 0;
				Array.isArray(r) ? (i = r[0], u = r[1]) : r.hasOwnProperty("value") ? (i = r.value, Array.isArray(r.value) ? (i = r.value[0], u = r.value[1]) : typeof r.value == "string" && (i = r.value)) : typeof r == "string" && (i = r), e.addFrame(t, i, u, l(r, "delay", y), s(r, "duration", b), s(r, "hold", C), s(r, "repeat", w), s(r, "repeatDelay", T), a(r, "flipX", D), a(r, "flipY", O));
			} else {
				var d = p(n, r), f = c(s(r, "interpolation", k));
				e.add(t, n, d.getEnd, d.getStart, d.getActive, o(s(r, "ease", S), s(r, "easeParams", x)), l(r, "delay", y), s(r, "duration", b), a(r, "yoyo", E), s(r, "hold", C), s(r, "repeat", w), s(r, "repeatDelay", T), a(r, "flipX", D), a(r, "flipY", O), f, f ? r : null);
			}
		}, j = new h(e, _), M = 0; M < v.length; M++) for (var N = v[M].key, P = v[M].value, F = 0; F < _.length; F++) N === "scale" && !_[F].hasOwnProperty("scale") ? (A(j, F, "scaleX", P), A(j, F, "scaleY", P)) : A(j, F, N, P);
		j.completeDelay = i(t, "completeDelay", 0), j.loop = Math.round(i(t, "loop", 0)), j.loopDelay = Math.round(i(t, "loopDelay", 0)), j.paused = a(t, "paused", !1), j.persist = a(t, "persist", !1), j.callbackScope = s(t, "callbackScope", j);
		for (var ee = n.TYPES, te = 0; te < ee.length; te++) {
			var ne = ee[te], I = f(t, ne, !1);
			if (I) {
				var L = f(t, ne + "Params", []);
				j.setCallback(ne, I, L);
			}
		}
		return j;
	};
})), rg = /* @__PURE__ */ e(((e, t) => {
	t.exports = {
		GetBoolean: jn(),
		GetEaseFunction: np(),
		GetInterpolationFunction: rp(),
		GetNewValue: Mh(),
		GetProps: Ph(),
		GetTargets: Fh(),
		GetValueOp: Ih(),
		NumberTweenBuilder: eg(),
		StaggerBuilder: tg(),
		TweenBuilder: ng()
	};
})), ig = /* @__PURE__ */ e(((e, t) => {
	var n = nt(), r = Jh(), i = c(), a = qh(), o = Wl(), s = Y(), l = Mn(), u = new i({
		Extends: r,
		initialize: function(e) {
			r.call(this, e), this.currentTween = null, this.currentIndex = 0;
		},
		init: function() {
			return this.loopCounter = this.loop === -1 ? l.MAX : this.loop, this.setCurrentTween(0), this.startDelay > 0 && !this.isStartDelayed() ? this.setStartDelayState() : this.setActiveState(), this;
		},
		add: function(e) {
			var t = this.parent.create(e);
			Array.isArray(t) || (t = [t]);
			for (var n = this.data, r = 0; r < t.length; r++) {
				var i = t[r];
				i.parent = this, n.push(i.reset());
			}
			return this.totalData = n.length, this;
		},
		remove: function(e) {
			return n(this.data, e), e.setRemovedState(), e === this.currentTween && this.nextTween(), this.totalData = this.data.length, this;
		},
		hasTarget: function(e) {
			for (var t = this.data, n = 0; n < this.totalData; n++) if (t[n].hasTarget(e)) return !0;
			return !1;
		},
		restart: function() {
			return this.isDestroyed() ? (console.warn("Cannot restart destroyed TweenChain", this), this) : (this.isRemoved() && this.parent.makeActive(this), this.resetTweens(), this.paused = !1, this.init());
		},
		reset: function(e) {
			return e.seek(), e.setActiveState(), this;
		},
		makeActive: function(e) {
			return e.reset(), e.setActiveState(), this;
		},
		nextState: function() {
			if (this.loopCounter > 0) this.loopCounter--, this.resetTweens(), this.loopDelay > 0 ? (this.countdown = this.loopDelay, this.setLoopDelayState()) : (this.setActiveState(), this.dispatchEvent(a.TWEEN_LOOP, "onLoop"));
			else if (this.completeDelay > 0) this.countdown = this.completeDelay, this.setCompleteDelayState();
			else return this.onCompleteHandler(), !0;
			return !1;
		},
		play: function() {
			return this.isDestroyed() ? (console.warn("Cannot play destroyed TweenChain", this), this) : ((this.isPendingRemove() || this.isPending()) && this.resetTweens(), this.paused = !1, this.startDelay > 0 && !this.isStartDelayed() ? this.setStartDelayState() : this.setActiveState(), this);
		},
		resetTweens: function() {
			for (var e = this.data, t = this.totalData, n = 0; n < t; n++) e[n].reset(!1);
			this.setCurrentTween(0);
		},
		update: function(e) {
			if (this.isPendingRemove() || this.isDestroyed()) return !this.persist || (this.setFinishedState(), !1);
			if (this.isFinished() || this.paused) return !1;
			if (e *= this.parent.timeScale, this.isLoopDelayed()) return this.updateLoopCountdown(e), !1;
			if (this.isCompleteDelayed()) return this.updateCompleteDelay(e), !1;
			this.hasStarted || (this.startDelay -= e, this.startDelay <= 0 && (this.hasStarted = !0, this.dispatchEvent(a.TWEEN_START, "onStart"), e = 0));
			var t = !1;
			return this.isActive() && this.currentTween && (this.currentTween.update(e) && this.nextTween() && this.nextState(), t = this.isPendingRemove(), t && this.persist && (this.setFinishedState(), t = !1)), t;
		},
		nextTween: function() {
			return this.currentIndex++, this.currentIndex === this.totalData || (this.setCurrentTween(this.currentIndex), !1);
		},
		setCurrentTween: function(e) {
			this.currentIndex = e, this.currentTween = this.data[e], this.currentTween.setActiveState();
		},
		dispatchEvent: function(e, t) {
			this.emit(e, this);
			var n = this.callbacks[t];
			n && n.func.apply(this.callbackScope, [this].concat(n.params));
		},
		destroy: function() {
			r.prototype.destroy.call(this), this.currentTween = null;
		}
	});
	s.register("tweenchain", function(e) {
		return this.scene.sys.tweens.chain(e);
	}), o.register("tweenchain", function(e) {
		return this.scene.sys.tweens.create(e);
	}), t.exports = u;
})), ag = /* @__PURE__ */ e(((e, t) => {
	var n = Jh(), r = qd(), i = jn(), a = Fh(), o = C(), s = ng(), c = ig();
	t.exports = function(e, t) {
		if (t instanceof c) return t.parent = e, t;
		var l = new c(e);
		l.startDelay = o(t, "delay", 0), l.completeDelay = r(t, "completeDelay", 0), l.loop = Math.round(r(t, "loop", o(t, "repeat", 0))), l.loopDelay = Math.round(r(t, "loopDelay", o(t, "repeatDelay", 0))), l.paused = i(t, "paused", !1), l.persist = i(t, "persist", !1), l.callbackScope = o(t, "callbackScope", l);
		var u, d = n.TYPES;
		for (u = 0; u < d.length; u++) {
			var f = d[u], p = o(t, f, !1);
			if (p) {
				var m = o(t, f + "Params", []);
				l.setCallback(f, p, m);
			}
		}
		var h = o(t, "tweens", null);
		if (Array.isArray(h)) {
			var g = [], _ = a(t), v = void 0;
			for (_ && (v = { targets: _ }), u = 0; u < h.length; u++) g.push(s(l, h[u], v));
			l.add(g);
		}
		return l;
	};
})), og = /* @__PURE__ */ e(((e, t) => {
	var n = nt(), r = c(), i = Ve(), a = eg(), o = q(), s = J(), l = tg(), u = $h(), d = ng(), f = ig(), p = ag(), m = new r({
		initialize: function(e) {
			this.scene = e, this.events = e.sys.events, this.timeScale = 1, this.paused = !1, this.processing = !1, this.tweens = [], this.time = 0, this.startTime = 0, this.nextTime = 0, this.prevTime = 0, this.maxLag = 500, this.lagSkip = 33, this.gap = 1e3 / 240, this.events.once(s.BOOT, this.boot, this), this.events.on(s.START, this.start, this);
		},
		boot: function() {
			this.events.once(s.DESTROY, this.destroy, this);
		},
		start: function() {
			this.timeScale = 1, this.paused = !1, this.startTime = Date.now(), this.prevTime = this.startTime, this.nextTime = this.gap, this.events.on(s.UPDATE, this.update, this), this.events.once(s.SHUTDOWN, this.shutdown, this);
		},
		create: function(e) {
			Array.isArray(e) || (e = [e]);
			for (var t = [], n = 0; n < e.length; n++) {
				var r = e[n];
				r instanceof u || r instanceof f ? t.push(r) : Array.isArray(r.tweens) ? t.push(p(this, r)) : t.push(d(this, r));
			}
			return t.length === 1 ? t[0] : t;
		},
		add: function(e) {
			var t = e, n = this.tweens;
			return t instanceof u || t instanceof f || (t = Array.isArray(t.tweens) ? p(this, t) : d(this, t)), n.push(t.reset()), t;
		},
		addMultiple: function(e) {
			for (var t, n = [], r = this.tweens, i = 0; i < e.length; i++) t = e[i], t instanceof u || t instanceof f || (t = Array.isArray(t.tweens) ? p(this, t) : d(this, t)), r.push(t.reset()), n.push(t);
			return n;
		},
		chain: function(e) {
			var t = p(this, e);
			return this.tweens.push(t.init()), t;
		},
		getChainedTweens: function(e) {
			return e.getChainedTweens();
		},
		has: function(e) {
			return this.tweens.indexOf(e) > -1;
		},
		existing: function(e) {
			return this.has(e) || this.tweens.push(e.reset()), this;
		},
		addCounter: function(e) {
			var t = a(this, e);
			return this.tweens.push(t.reset()), t;
		},
		stagger: function(e, t) {
			return l(e, t);
		},
		setLagSmooth: function(e, t) {
			return e === void 0 && (e = 1e8), t === void 0 && (t = 0), this.maxLag = e, this.lagSkip = Math.min(t, this.maxLag), this;
		},
		setFps: function(e) {
			return e === void 0 && (e = 240), this.gap = 1e3 / e, this.nextTime = this.time * 1e3 + this.gap, this;
		},
		getDelta: function(e) {
			var t = Date.now() - this.prevTime;
			t > this.maxLag && (this.startTime += t - this.lagSkip), this.prevTime += t;
			var n = this.prevTime - this.startTime, r = n - this.nextTime, i = n - this.time * 1e3;
			return r > 0 || e ? (n /= 1e3, this.time = n, this.nextTime += r + (r >= this.gap ? 4 : this.gap - r)) : i = 0, i;
		},
		tick: function() {
			return this.step(!0), this;
		},
		update: function() {
			this.paused || this.step(!1);
		},
		step: function(e) {
			e === void 0 && (e = !1);
			var t = this.getDelta(e);
			if (!(t <= 0)) {
				this.processing = !0;
				var n, r, i = [], a = this.tweens;
				for (n = 0; n < a.length; n++) r = a[n], r.update(t) && i.push(r);
				var o = i.length;
				if (o && a.length > 0) {
					for (n = 0; n < o; n++) {
						r = i[n];
						var s = a.indexOf(r);
						s > -1 && (r.isPendingRemove() || r.isDestroyed()) && (a.splice(s, 1), r.destroy());
					}
					i.length = 0;
				}
				this.processing = !1;
			}
		},
		remove: function(e) {
			return this.processing ? e.setPendingRemoveState() : (n(this.tweens, e), e.setRemovedState()), this;
		},
		reset: function(e) {
			return this.existing(e), e.seek(), e.setActiveState(), this;
		},
		makeActive: function(e) {
			return this.existing(e), e.setActiveState(), this;
		},
		each: function(e, t) {
			var n, r = [null];
			for (n = 1; n < arguments.length; n++) r.push(arguments[n]);
			return this.tweens.forEach(function(n) {
				r[0] = n, e.apply(t, r);
			}), this;
		},
		getTweens: function() {
			return this.tweens.slice();
		},
		getTweensOf: function(e) {
			var t = [], n = this.tweens;
			e = Array.isArray(e) ? i(e) : [e];
			for (var r = e.length, a = 0; a < n.length; a++) for (var o = n[a], s = 0; s < r; s++) !o.isDestroyed() && o.hasTarget(e[s]) && t.push(o);
			return t;
		},
		getGlobalTimeScale: function() {
			return this.timeScale;
		},
		setGlobalTimeScale: function(e) {
			return this.timeScale = e, this;
		},
		isTweening: function(e) {
			for (var t = this.tweens, n, r = 0; r < t.length; r++) if (n = t[r], n.isPlaying() && n.hasTarget(e)) return !0;
			return !1;
		},
		killAll: function() {
			for (var e = this.processing ? this.getTweens() : this.tweens, t = 0; t < e.length; t++) e[t].destroy();
			return this.processing || (e.length = 0), this;
		},
		killTweensOf: function(e) {
			for (var t = this.getTweensOf(e), n = 0; n < t.length; n++) t[n].destroy();
			return this;
		},
		pauseAll: function() {
			return this.paused = !0, this;
		},
		resumeAll: function() {
			return this.paused = !1, this;
		},
		shutdown: function() {
			this.killAll(), this.tweens = [], this.events.off(s.UPDATE, this.update, this), this.events.off(s.SHUTDOWN, this.shutdown, this);
		},
		destroy: function() {
			this.shutdown(), this.events.off(s.START, this.start, this), this.scene = null, this.events = null;
		}
	});
	o.register("TweenManager", m, "tweens"), t.exports = m;
})), sg = /* @__PURE__ */ e(((e, t) => {
	t.exports = {
		States: Mn(),
		Builders: rg(),
		Events: qh(),
		TweenManager: og(),
		Tween: $h(),
		TweenData: Zh(),
		TweenFrameData: Qh(),
		BaseTween: Jh(),
		TweenChain: ig()
	};
})), cg = /* @__PURE__ */ e(((e, t) => {
	t.exports = {
		SoundManagerCreator: Rd(),
		Events: Od(),
		BaseSound: Ad(),
		BaseSoundManager: kd(),
		WebAudioSound: Id(),
		WebAudioSoundManager: Ld(),
		HTML5AudioSound: jd(),
		HTML5AudioSoundManager: Md(),
		NoAudioSound: Nd(),
		NoAudioSoundManager: Pd()
	};
})), lg = /* @__PURE__ */ e(((e, a) => {
	t();
	var s = i(), l = o(), u = {
		Animations: le(),
		BlendModes: n(),
		Cache: he(),
		Cameras: { Scene2D: Ri() },
		Core: _c(),
		Class: c(),
		Data: Ec(),
		Display: { Masks: Dc() },
		DOM: Bc(),
		Events: Hc(),
		FX: Bt(),
		Game: zd(),
		GameObjects: {
			DisplayList: Vd(),
			GameObjectCreator: Wl(),
			GameObjectFactory: Y(),
			UpdateList: Kd(),
			Components: Zn(),
			BuildGameObject: Jd(),
			BuildGameObjectAnimation: Yd(),
			GameObject: Vu(),
			Graphics: uf(),
			Image: Gu(),
			Layer: mf(),
			Sprite: vf(),
			Text: Ef(),
			Container: jf(),
			TileSprite: Ff(),
			Rectangle: Wf(),
			Arc: tp(),
			Particles: Mp(),
			Shape: If(),
			Factories: {
				Graphics: Np(),
				Image: Pp(),
				Layer: Fp(),
				Sprite: Ip(),
				Text: Lp(),
				Container: Rp(),
				TileSprite: zp(),
				Rectangle: Bp(),
				Arc: Vp(),
				Particles: Hp()
			},
			Creators: {
				Graphics: Up(),
				Image: Wp(),
				Layer: Gp(),
				Sprite: Kp(),
				Text: qp()
			}
		},
		Input: Vm(),
		Loader: {
			FileTypes: {
				AnimationJSONFile: Ym(),
				AtlasJSONFile: Qm(),
				AudioFile: eh(),
				AudioSpriteFile: th(),
				HTML5AudioFile: $m(),
				ImageFile: Xm(),
				JSONFile: Jm(),
				MultiAtlasFile: nh(),
				PluginFile: rh(),
				ScriptFile: ih(),
				SpriteSheetFile: ah(),
				TextFile: oh(),
				XMLFile: sh()
			},
			File: qm(),
			FileTypesManager: $(),
			GetURL: Um(),
			LoaderPlugin: lh(),
			MergeXHRSettings: Gm(),
			MultiFile: Zm(),
			XHRLoader: Km(),
			XHRSettings: Wm()
		},
		Math: {
			Between: se(),
			DegToRad: An(),
			FloatBetween: Yi(),
			RadToDeg: eo(),
			Vector2: K()
		},
		Plugins: fh(),
		Renderer: vh(),
		Scale: yh(),
		ScaleModes: r(),
		Scene: mu(),
		Scenes: xh(),
		Structs: Ch(),
		Textures: Th(),
		Time: jh(),
		Tweens: sg()
	};
	typeof FEATURE_SOUND && (u.Sound = cg()), u = l(!1, u, s), a.exports = u, globalThis.Phaser = u;
}));
export default lg();
