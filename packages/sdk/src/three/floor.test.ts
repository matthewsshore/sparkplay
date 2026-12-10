import { describe, expect, it } from 'vitest';
import { floorStyle, horizonColor, shade, wallColor } from './floor.js';

describe('floors', () => {
  it('picks a floor style from the slot name', () => {
    expect(floorStyle('space-station-floor')).toBe('metal');
    expect(floorStyle('engine-room-floor')).toBe('metal');
    expect(floorStyle('grass-roof-deck')).toBe('metal'); // the last familiar word wins
    expect(floorStyle('kitchen-floor')).toBe('wood');
    expect(floorStyle('meadow')).toBe('grass');
    expect(floorStyle('castle-courtyard')).toBe('stone');
    expect(floorStyle('sunny-beach')).toBe('sand');
    expect(floorStyle('frozen-lake')).toBe('water');
    expect(floorStyle('snowy-hills')).toBe('grass');
    expect(floorStyle('ice')).toBe('ice');
    expect(floorStyle('rocks')).toBe('stone'); // plural
    expect(floorStyle('bg-1')).toBe('tiles');
  });

  it('shades colors lighter and darker', () => {
    expect(shade('#808080', 0)).toBe('#808080');
    expect(shade('#808080', 1)).toBe('#ffffff');
    expect(shade('#808080', -1)).toBe('#000000');
    expect(shade('#ff0000', -0.5)).toBe('#800000');
    expect(shade('#fff', -1)).toBe('#000000');
  });

  it('gives each floor a matching wall', () => {
    expect(wallColor('grass', '#4caf50')).toBe('#3f7d3a');
    expect(wallColor('ice', '#ddeeff')).toBe('#e8f3ff');
    expect(wallColor('metal', '#808080')).toBe(shade('#808080', -0.35));
  });
});

describe('the far hills round a walk-around floor', () => {
  const day = { grass: '#5fa84a', grassFromLook: false, film: true };
  it("take the floor's color: sand hills round a desert, not the day light's green", () => {
    expect(horizonColor({ ...day, style: 'sand', floor: '#f2d39b' })).toBe(shade('#f2d39b', -0.15));
    expect(horizonColor({ ...day, style: 'ice', floor: '#ffffff' })).toBe('#e6f0fb');
  });
  it("stay the look's grass on a grass floor, or when the kid's picture gave the ground a color", () => {
    expect(horizonColor({ ...day, style: 'grass', floor: '#00ff00' })).toBe(
      shade('#5fa84a', -0.05),
    );
    expect(
      horizonColor({
        ...day,
        style: 'sand',
        floor: '#f2d39b',
        grass: '#c08040',
        grassFromLook: true,
      }),
    ).toBe(shade('#c08040', -0.05));
  });
});
