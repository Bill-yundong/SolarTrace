import { describe, it, expect } from 'vitest';
import { vec3, degToRad, radToDeg } from '../../geometry/vector3';

describe('Vector3 Module', () => {
  describe('vec3.create', () => {
    it('should create a zero vector by default', () => {
      const v = vec3.create();
      expect(v.x).toBe(0);
      expect(v.y).toBe(0);
      expect(v.z).toBe(0);
    });

    it('should create a vector with specified values', () => {
      const v = vec3.create(3, 4, 5);
      expect(v.x).toBe(3);
      expect(v.y).toBe(4);
      expect(v.z).toBe(5);
    });
  });

  describe('vec3.add', () => {
    it('should add two vectors correctly', () => {
      const a = vec3.create(1, 2, 3);
      const b = vec3.create(4, 5, 6);
      const result = vec3.add(a, b);
      expect(result.x).toBe(5);
      expect(result.y).toBe(7);
      expect(result.z).toBe(9);
    });

    it('should handle zero vectors', () => {
      const a = vec3.create(1, 2, 3);
      const b = vec3.create(0, 0, 0);
      const result = vec3.add(a, b);
      expect(result.x).toBe(1);
      expect(result.y).toBe(2);
      expect(result.z).toBe(3);
    });
  });

  describe('vec3.subtract', () => {
    it('should subtract two vectors correctly', () => {
      const a = vec3.create(5, 7, 9);
      const b = vec3.create(1, 2, 3);
      const result = vec3.subtract(a, b);
      expect(result.x).toBe(4);
      expect(result.y).toBe(5);
      expect(result.z).toBe(6);
    });
  });

  describe('vec3.multiply', () => {
    it('should multiply a vector by scalar correctly', () => {
      const v = vec3.create(1, 2, 3);
      const result = vec3.multiply(v, 2);
      expect(result.x).toBe(2);
      expect(result.y).toBe(4);
      expect(result.z).toBe(6);
    });

    it('should handle scalar of 0', () => {
      const v = vec3.create(1, 2, 3);
      const result = vec3.multiply(v, 0);
      expect(result.x).toBe(0);
      expect(result.y).toBe(0);
      expect(result.z).toBe(0);
    });
  });

  describe('vec3.dot', () => {
    it('should calculate dot product correctly', () => {
      const a = vec3.create(1, 2, 3);
      const b = vec3.create(4, 5, 6);
      const result = vec3.dot(a, b);
      expect(result).toBe(32);
    });

    it('should return 0 for perpendicular vectors', () => {
      const a = vec3.create(1, 0, 0);
      const b = vec3.create(0, 1, 0);
      const result = vec3.dot(a, b);
      expect(result).toBe(0);
    });
  });

  describe('vec3.cross', () => {
    it('should calculate cross product correctly', () => {
      const a = vec3.create(1, 0, 0);
      const b = vec3.create(0, 1, 0);
      const result = vec3.cross(a, b);
      expect(result.x).toBe(0);
      expect(result.y).toBe(0);
      expect(result.z).toBe(1);
    });

    it('should return zero vector for parallel vectors', () => {
      const a = vec3.create(1, 2, 3);
      const b = vec3.create(2, 4, 6);
      const result = vec3.cross(a, b);
      expect(result.x).toBe(0);
      expect(result.y).toBe(0);
      expect(result.z).toBe(0);
    });
  });

  describe('vec3.length', () => {
    it('should calculate length correctly for unit vectors', () => {
      const v = vec3.create(1, 0, 0);
      expect(vec3.length(v)).toBe(1);
    });

    it('should calculate length correctly for 3-4-5 triangle', () => {
      const v = vec3.create(3, 4, 0);
      expect(vec3.length(v)).toBe(5);
    });

    it('should return 0 for zero vector', () => {
      const v = vec3.create(0, 0, 0);
      expect(vec3.length(v)).toBe(0);
    });
  });

  describe('vec3.normalize', () => {
    it('should normalize a unit vector to itself', () => {
      const v = vec3.create(1, 0, 0);
      const result = vec3.normalize(v);
      expect(result.x).toBe(1);
      expect(result.y).toBe(0);
      expect(result.z).toBe(0);
    });

    it('should normalize a non-unit vector', () => {
      const v = vec3.create(3, 4, 0);
      const result = vec3.normalize(v);
      expect(result.x).toBeCloseTo(0.6, 5);
      expect(result.y).toBeCloseTo(0.8, 5);
      expect(result.z).toBe(0);
    });

    it('should handle zero vector', () => {
      const v = vec3.create(0, 0, 0);
      const result = vec3.normalize(v);
      expect(result.x).toBe(0);
      expect(result.y).toBe(0);
      expect(result.z).toBe(0);
    });
  });

  describe('vec3.distance', () => {
    it('should calculate distance between two points', () => {
      const a = vec3.create(0, 0, 0);
      const b = vec3.create(3, 4, 0);
      expect(vec3.distance(a, b)).toBe(5);
    });
  });

  describe('vec3.project', () => {
    it('should project vector onto plane perpendicular to normal', () => {
      const v = vec3.create(1, 1, 0);
      const normal = vec3.create(1, 0, 0);
      const result = vec3.project(v, normal);
      expect(result.x).toBeCloseTo(0, 5);
      expect(result.y).toBeCloseTo(1, 5);
      expect(result.z).toBeCloseTo(0, 5);
    });
  });

  describe('vec3.rotateX', () => {
    it('should rotate vector around X axis by 90 degrees', () => {
      const v = vec3.create(0, 1, 0);
      const result = vec3.rotateX(v, Math.PI / 2);
      expect(result.x).toBe(0);
      expect(result.y).toBeCloseTo(0, 5);
      expect(result.z).toBeCloseTo(1, 5);
    });
  });

  describe('vec3.rotateY', () => {
    it('should rotate vector around Y axis by 90 degrees', () => {
      const v = vec3.create(1, 0, 0);
      const result = vec3.rotateY(v, Math.PI / 2);
      expect(result.x).toBeCloseTo(0, 5);
      expect(result.y).toBe(0);
      expect(result.z).toBeCloseTo(-1, 5);
    });
  });

  describe('vec3.toArray and vec3.fromArray', () => {
    it('should convert vector to array and back', () => {
      const v = vec3.create(1, 2, 3);
      const arr = vec3.toArray(v);
      expect(arr).toEqual([1, 2, 3]);
      const restored = vec3.fromArray(arr);
      expect(restored.x).toBe(1);
      expect(restored.y).toBe(2);
      expect(restored.z).toBe(3);
    });
  });

  describe('degToRad and radToDeg', () => {
    it('should convert degrees to radians correctly', () => {
      expect(degToRad(0)).toBe(0);
      expect(degToRad(180)).toBeCloseTo(Math.PI, 10);
      expect(degToRad(90)).toBeCloseTo(Math.PI / 2, 10);
    });

    it('should convert radians to degrees correctly', () => {
      expect(radToDeg(0)).toBe(0);
      expect(radToDeg(Math.PI)).toBeCloseTo(180, 10);
      expect(radToDeg(Math.PI / 2)).toBeCloseTo(90, 10);
    });

    it('should be inverse operations', () => {
      const degrees = 45;
      const radians = degToRad(degrees);
      const backToDegrees = radToDeg(radians);
      expect(backToDegrees).toBeCloseTo(degrees, 10);
    });
  });
});
