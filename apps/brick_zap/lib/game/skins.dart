/// One flat disc of a ball: radius and offset in ball radii, ARGB color.
typedef Disc = ({double r, double dx, double dy, int color});

/// A ball look, drawn as a few discs so that hundreds of balls need only one
/// draw call per disc.
class BallSkin {
  const BallSkin(this.name, this.price, this.discs, {this.trail});

  final String name;

  /// In gems; 0 = free.
  final int price;
  final List<Disc> discs;

  /// ARGB color of the comet tail, if any.
  final int? trail;
}

const _ink = 0xFF060914;
const _shine = (r: 0.26, dx: -0.3, dy: -0.34, color: 0xCCFFFFFF);

const ballSkins = [
  BallSkin('Lime', 0, [
    (r: 1.0, dx: 0, dy: 0, color: _ink),
    (r: 0.8, dx: 0, dy: 0, color: 0xFFA3E635),
    _shine,
  ]),
  BallSkin('Frost', 15, [
    (r: 1.0, dx: 0, dy: 0, color: _ink),
    (r: 0.8, dx: 0, dy: 0, color: 0xFF38DDF8),
    (r: 0.5, dx: 0, dy: 0, color: 0xFFE6FBFF),
  ]),
  BallSkin('Cherry', 30, [
    (r: 1.0, dx: 0, dy: 0, color: _ink),
    (r: 0.8, dx: 0, dy: 0, color: 0xFFFF3D68),
    _shine,
  ]),
  BallSkin('Halo', 45, [
    (r: 1.0, dx: 0, dy: 0, color: 0xFFFFE27A),
    (r: 0.66, dx: 0, dy: 0, color: _ink),
    (r: 0.36, dx: 0, dy: 0, color: 0xFFFFE27A),
  ]),
  BallSkin('Peeper', 60, [
    (r: 1.0, dx: 0, dy: 0, color: _ink),
    (r: 0.84, dx: 0, dy: 0, color: 0xFFFFFFFF),
    (r: 0.5, dx: 0, dy: 0.14, color: 0xFF6366F1),
    (r: 0.25, dx: 0, dy: 0.18, color: _ink),
  ]),
  BallSkin('Target', 80, [
    (r: 1.0, dx: 0, dy: 0, color: 0xFFFFFFFF),
    (r: 0.78, dx: 0, dy: 0, color: 0xFFFF3D68),
    (r: 0.52, dx: 0, dy: 0, color: 0xFFFFFFFF),
    (r: 0.26, dx: 0, dy: 0, color: 0xFFFF3D68),
  ]),
  BallSkin('Moon', 100, [
    (r: 1.0, dx: 0, dy: 0, color: _ink),
    (r: 0.82, dx: 0, dy: 0, color: 0xFFE3E6FF),
    (r: 0.24, dx: 0.3, dy: -0.2, color: 0xFFA9AEDB),
    (r: 0.3, dx: -0.22, dy: 0.26, color: 0xFFA9AEDB),
  ]),
  BallSkin('Comet', 130, [
    (r: 1.0, dx: 0, dy: 0, color: _ink),
    (r: 0.8, dx: 0, dy: 0, color: 0xFFFFA24C),
    (r: 0.42, dx: 0, dy: 0, color: 0xFFFFF1B8),
  ], trail: 0xFFFF7A2F),
  BallSkin('Plasma', 160, [
    (r: 1.0, dx: 0, dy: 0, color: 0xFFC77DFF),
    (r: 0.7, dx: 0, dy: 0, color: 0xFF3B1478),
    (r: 0.4, dx: 0, dy: 0, color: 0xFFFF9CF2),
  ], trail: 0xFF9D4BFF),
  BallSkin('Aurora', 200, [
    (r: 1.0, dx: 0, dy: 0, color: _ink),
    (r: 0.82, dx: 0, dy: 0, color: 0xFF2DF0A8),
    (r: 0.5, dx: 0.12, dy: 0.14, color: 0xFF38A6FF),
    _shine,
  ], trail: 0xFF2DF0A8),
];
