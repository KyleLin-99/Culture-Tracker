import { describe, expect, it } from '@jest/globals';

import { isAlreadyUploaded, MAX_PHOTO_SIDE, photoKey, scaledSize, shrinkTo } from '../photos';

describe('shrinking photos', () => {
  it('leaves a small photo alone', () => {
    expect(shrinkTo(1200, 900)).toBeNull();
    expect(shrinkTo(MAX_PHOTO_SIDE, 800)).toBeNull();
  });

  it('shrinks by the longer side, keeping the shape', () => {
    expect(shrinkTo(4000, 3000)).toEqual({ width: MAX_PHOTO_SIDE });
    expect(shrinkTo(3000, 4000)).toEqual({ height: MAX_PHOTO_SIDE });
    expect(shrinkTo(3000, 3000)).toEqual({ width: MAX_PHOTO_SIDE });
  });

  it('shrinks anyway when the size is unknown', () => {
    expect(shrinkTo(0, 0)).toEqual({ width: MAX_PHOTO_SIDE });
  });

  it('gives exact pixel sizes for a canvas', () => {
    expect(scaledSize(4000, 3000)).toEqual({ width: 1600, height: 1200 });
    expect(scaledSize(3000, 4000)).toEqual({ width: 1200, height: 1600 });
    expect(scaledSize(800, 600)).toEqual({ width: 800, height: 600 });
  });
});

describe('where photos are stored', () => {
  it("puts a photo in its lab's folder, named for its history entry", () => {
    expect(photoKey('lab-1', 'event-9')).toBe('lab-1/event-9.jpg');
  });

  it('treats "already exists" as a finished upload, and nothing else', () => {
    expect(isAlreadyUploaded({ statusCode: '409', message: 'x' })).toBe(true);
    expect(isAlreadyUploaded({ statusCode: 409 })).toBe(true);
    expect(isAlreadyUploaded({ message: 'The resource already exists' })).toBe(true);
    expect(isAlreadyUploaded({ statusCode: '403', message: 'new row violates row-level security policy' })).toBe(false);
    expect(isAlreadyUploaded(null)).toBe(false);
  });
});
