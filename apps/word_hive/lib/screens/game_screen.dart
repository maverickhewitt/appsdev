import 'dart:math';

import 'package:mav_ads/mav_ads.dart';
import 'package:mav_ui/mav_ui.dart';
import 'package:material_ui/material_ui.dart';

import '../game/hive_game.dart';
import '../game/levels.dart';
import '../services/feedback.dart';
import '../services/progress.dart';
import '../theme.dart';
import '../widgets/crossword_view.dart';
import '../widgets/letter_wheel.dart';
import '../widgets/pieces.dart';
import '../widgets/scenes.dart';

/// How to play; shown on the first level and behind every ? button.
Future<void> showHelp(BuildContext context) => showGameDialog<void>(
  context: context,
  // The kit's dialog cannot scroll: leave the picture out on tiny screens.
  icon: MediaQuery.sizeOf(context).height < 600 ? null : Icons.swipe_rounded,
  title: 'HOW TO PLAY',
  dismissible: true,
  message:
      'Swipe across letters to spell words and fill every square.\n'
      'Extra words fill the Honey Jar. A full jar pays coins for hints.',
  actions: (ctx) => [
    ChunkyButton(label: 'GOT IT', onPressed: () => Navigator.of(ctx).pop()),
  ],
);

/// What the bubble above the wheel says.
class _Bubble {
  const _Bubble(this.text, this.color, {this.icon});
  final String text;
  final Color color;
  final IconData? icon;
}

class GameScreen extends StatefulWidget {
  const GameScreen({super.key, required this.level});

  /// Counted from 0.
  final int level;

  @override
  State<GameScreen> createState() => GameScreenState();
}

class GameScreenState extends State<GameScreen> with TickerProviderStateMixin {
  final _random = Random();
  final _bubble = ValueNotifier<_Bubble?>(null);
  final _stackKey = GlobalKey();
  final _gridKey = GlobalKey();
  final _letterKey = GlobalKey();
  final _pickKey = GlobalKey();
  final _rocketKey = GlobalKey();

  late final _show = AnimationController(
    vsync: this,
    duration: const Duration(milliseconds: 950),
  );
  late final _confetti = AnimationController(
    vsync: this,
    duration: const Duration(milliseconds: 1900),
  );
  late final _shake = AnimationController(
    vsync: this,
    duration: const Duration(milliseconds: 420),
  );

  late int _level;
  late HiveGame _game;
  List<Flight> _flights = const [];
  bool _picking = false;

  /// The last square is open: no more input until the next level.
  bool _finishing = false;
  bool _dialogOpen = false;

  Progress get _p => Progress.instance;
  bool get _replay => _level < _p.finished;

  @visibleForTesting
  HiveGame get game => _game;

  @override
  void initState() {
    super.initState();
    _load(widget.level);
    if (!_p.helpSeen) {
      WidgetsBinding.instance.addPostFrameCallback((_) async {
        if (!mounted) return;
        _p.helpSeen = true;
        await _dialog(() => showHelp(context));
      });
    }
  }

  @override
  void dispose() {
    _show.dispose();
    _confetti.dispose();
    _shake.dispose();
    _bubble.dispose();
    super.dispose();
  }

  void _load(int level) {
    _level = level;
    _game = _p.loadGame(level);
    _flights = const [];
    _picking = false;
    _finishing = false;
    _bubble.value = null;
  }

  Future<T?> _dialog<T>(Future<T?> Function() show) async {
    if (_dialogOpen) return null;
    setState(() => _dialogOpen = true);
    final result = await show();
    if (mounted) setState(() => _dialogOpen = false);
    return result;
  }

  void _snack(String text) => ScaffoldMessenger.of(context)
    ..hideCurrentSnackBar()
    ..showSnackBar(SnackBar(content: Text(text)));

  // ----------------------------------------------------------------- Words

  void _onWord(String word, List<Offset> from) {
    if (word.isEmpty) {
      _bubble.value = null;
      return;
    }
    final before = {..._game.open};
    final guess = _game.submit(word);
    final shown = word.toUpperCase();
    switch (guess.kind) {
      case GuessKind.found:
        _bubble.value = _Bubble(shown, GameColors.lime);
        _p.addWord();
        Fx.play(Sfx.clear);
        Fx.medium();
        final cells = guess.word!.cells;
        _opened([
          for (final (i, c) in cells.indexed)
            Flight(c, word[i], from[i], i, before.contains(c)),
        ]);
      case GuessKind.already:
        _bubble.value = const _Bubble('Already found', GameColors.sky);
        Fx.play(Sfx.tap);
      case GuessKind.bonus:
        // Old levels do not fill the jar, or it could be farmed.
        if (_replay) {
          _bubble.value = _Bubble(shown, GameColors.sun);
        } else {
          _bubble.value = _Bubble(
            '$shown  +1 honey',
            GameColors.sun,
            icon: Icons.water_drop_rounded,
          );
          _p.honey++;
          _p.addWord();
        }
        Fx.play(Sfx.bonus);
        Fx.medium();
        setState(() {});
        _p.saveGame(_level, _game);
      case GuessKind.bonusAgain:
        _bubble.value = const _Bubble('Already in the jar', GameColors.sky);
        Fx.play(Sfx.tap);
      case GuessKind.tooShort:
        _bubble.value = word.length < 2
            ? null
            : const _Bubble('3 letters or more', cream);
      case GuessKind.unknown:
        _bubble.value = _Bubble(shown, GameColors.coral);
        _shake.forward(from: 0);
        Fx.play(Sfx.error, volume: 0.5);
        Fx.light();
    }
  }

  /// Animates newly opened cells, saves, and ends the level if it is full.
  void _opened(List<Flight> flights) {
    final done = _game.isDone;
    var paid = 0;
    if (done) {
      // Booked before the show, so closing the app now loses nothing.
      _finishing = true;
      _picking = false;
      paid = _p.completeLevel(_level);
    } else {
      _p.saveGame(_level, _game);
    }
    setState(() => _flights = flights);
    final landing = _show.forward(from: 0);
    if (done) {
      landing.then((_) {
        if (mounted) _win(paid);
      });
    }
  }

  Future<void> _win(int paid) async {
    Fx.play(Sfx.win);
    Fx.heavy();
    _confetti.forward(from: 0);
    final last = _level + 1 >= levelCount;
    final chapterDone = (_level + 1) % levelsPerChapter == 0;
    final scene = scenes[_level ~/ levelsPerChapter];
    final praise = const [
      'SWEET!',
      'BUZZING!',
      'LOVELY!',
      'BRILLIANT!',
      'GOLDEN!',
    ];
    final next = await _dialog<bool>(
      () => showGameDialog<bool>(
        context: context,
        icon: chapterDone ? Icons.emoji_events_rounded : Icons.hive_rounded,
        title: last
            ? 'ALL DONE!'
            : chapterDone
            ? 'CHAPTER DONE!'
            : praise[_level % praise.length],
        titleColor: GameColors.sun,
        message: [
          if (last)
            'You finished all $levelCount levels.'
          else if (chapterDone)
            'You finished ${scene.name}.'
          else
            'Level ${_level + 1} complete.',
          if (paid > 0) '+$paid coins',
          if (_game.bonus.isNotEmpty) 'Bonus words: ${_game.bonus.length}',
        ].join('\n'),
        actions: (ctx) => [
          if (!last)
            ChunkyButton(
              label: 'NEXT LEVEL',
              icon: Icons.play_arrow_rounded,
              onPressed: () => Navigator.of(ctx).pop(true),
            ),
          ChunkyButton(
            label: 'HOME',
            icon: Icons.home_rounded,
            color: GameColors.sky,
            height: 52,
            fontSize: 20,
            onPressed: () => Navigator.of(ctx).pop(false),
          ),
        ],
      ),
    );
    if (!mounted) return;
    MavAds.instance.showInterstitial(
      onDone: () {
        if (!mounted) return;
        if (next == true) {
          setState(() => _load(_level + 1));
        } else {
          Navigator.of(context).popUntil((r) => r.isFirst);
        }
      },
    );
  }

  // ----------------------------------------------------------------- Hints

  bool get _busy => _finishing || _dialogOpen;

  Offset _centerOf(GlobalKey key) {
    final box = key.currentContext?.findRenderObject() as RenderBox?;
    return box?.localToGlobal(box.size.center(Offset.zero)) ?? Offset.zero;
  }

  void _launch(List<Cell> cells, GlobalKey from) => _opened([
    for (final (i, c) in cells.indexed)
      Flight(c, _game.level.grid[c]!, _centerOf(from), i, false),
  ]);

  void _letterHint() {
    if (_busy) return;
    if (!_p.spend(letterCost)) {
      _offerPick();
      return;
    }
    Fx.play(Sfx.pop);
    _launch(_game.revealRandom(1, _random), _letterKey);
  }

  void _onPickButton() {
    if (_busy) return;
    if (_picking) {
      setState(() => _picking = false);
    } else if (_game.freePicks > 0) {
      setState(() => _picking = true);
    } else {
      _offerPick();
    }
  }

  void _onRocketButton() {
    if (!_busy) _offerRocket();
  }

  /// Asks whether to pay with coins or with a video; null means neither.
  Future<String?> _offer({
    required IconData icon,
    required String title,
    required String message,
    required int cost,
  }) => _dialog<String>(
    () => showGameDialog<String>(
      context: context,
      icon: icon,
      title: title,
      message: message,
      dismissible: true,
      actions: (ctx) => [
        ChunkyButton(
          label: 'USE $cost COINS',
          icon: Icons.monetization_on_rounded,
          fontSize: 20,
          height: 54,
          onPressed: _p.coins >= cost
              ? () => Navigator.of(ctx).pop('coins')
              : null,
        ),
        ChunkyButton(
          label: 'FREE WITH VIDEO',
          icon: Icons.ondemand_video_rounded,
          color: GameColors.mint,
          fontSize: 20,
          height: 54,
          onPressed: () => Navigator.of(ctx).pop('video'),
        ),
        ChunkyButton(
          label: 'NOT NOW',
          color: GameColors.sky,
          fontSize: 18,
          height: 44,
          onPressed: () => Navigator.of(ctx).pop(),
        ),
      ],
    ),
  );

  Future<void> _offerPick() async {
    final choice = await _offer(
      icon: Icons.ads_click_rounded,
      title: 'PICK A SQUARE',
      message: 'Open any one square you choose.',
      cost: pickCost,
    );
    if (!mounted) return;
    if (choice == 'coins') setState(() => _picking = true);
    if (choice == 'video') _watch(grantPick);
  }

  Future<void> _offerRocket() async {
    final choice = await _offer(
      icon: Icons.rocket_launch_rounded,
      title: 'ROCKET',
      message: 'Opens $rocketLetters letters at once.',
      cost: rocketCost,
    );
    if (!mounted) return;
    if (choice == 'coins' && _p.spend(rocketCost)) fireRocket();
    if (choice == 'video') _watch(fireRocket);
  }

  void _watch(VoidCallback reward) {
    final shown = MavAds.instance.showRewarded(
      onReward: () {
        if (mounted) reward();
      },
    );
    if (!shown) _snack('No video available. Try again soon.');
  }

  /// Reward: open one square of the player's choice.
  @visibleForTesting
  void grantPick() {
    _game.freePicks++;
    _p.saveGame(_level, _game);
    setState(() => _picking = true);
  }

  /// Reward, or bought: open several letters at once.
  @visibleForTesting
  void fireRocket() {
    if (_finishing) return;
    Fx.play(Sfx.whoosh);
    Fx.heavy();
    _launch(_game.revealRandom(rocketLetters, _random), _rocketKey);
  }

  void _onTapCell(Cell cell) {
    if (_busy || !_picking) return;
    if (!_game.level.grid.containsKey(cell) || _game.open.contains(cell)) {
      return;
    }
    if (_game.freePicks > 0) {
      _game.freePicks--;
    } else if (!_p.spend(pickCost)) {
      setState(() => _picking = false);
      return;
    }
    _game.reveal(cell);
    _picking = false;
    Fx.play(Sfx.pop);
    Fx.medium();
    _launch([cell], _pickKey);
  }

  Future<void> _openJar() async {
    if (_busy) return;
    final full = _p.jarFull;
    final choice = await _dialog<String>(
      () => showGameDialog<String>(
        context: context,
        icon: Icons.hive_rounded,
        title: 'HONEY JAR',
        dismissible: true,
        message: full
            ? 'The jar is full!'
            : 'Find extra words that are not in the puzzle.\n'
                  '${_p.honey} of $jarSize bonus words so far. '
                  'A full jar pays $jarCoins coins.',
        actions: (ctx) => [
          if (full) ...[
            ChunkyButton(
              label: 'COLLECT $jarCoins',
              icon: Icons.monetization_on_rounded,
              onPressed: () => Navigator.of(ctx).pop('collect'),
            ),
            ChunkyButton(
              label: 'GET ${jarCoins * 2}',
              icon: Icons.ondemand_video_rounded,
              color: GameColors.mint,
              onPressed: () => Navigator.of(ctx).pop('double'),
            ),
          ] else
            ChunkyButton(label: 'OK', onPressed: () => Navigator.of(ctx).pop()),
        ],
      ),
    );
    if (!mounted) return;
    if (choice == 'collect') collectJar();
    if (choice == 'double') _watch(() => collectJar(doubled: true));
  }

  @visibleForTesting
  void collectJar({bool doubled = false}) {
    final paid = _p.collectJar(doubled: doubled);
    if (paid == 0) return;
    Fx.play(Sfx.bonus);
    Fx.medium();
    setState(() {});
    _snack('+$paid coins');
  }

  void _shuffle() {
    if (_busy) return;
    Fx.play(Sfx.slide);
    Fx.light();
    setState(() => _game.shuffle(_random));
    _p.saveGame(_level, _game);
  }

  // ---------------------------------------------------------------- Layout

  Rect? _cellRect(Cell cell) {
    final box = _gridKey.currentContext?.findRenderObject() as RenderBox?;
    if (box == null || !box.hasSize) return null;
    final r = GridLayout(box.size, _game.level).rect(cell);
    return box.localToGlobal(r.topLeft) & r.size;
  }

  Offset _toLocal(Offset global) {
    final box = _stackKey.currentContext?.findRenderObject() as RenderBox?;
    return box?.globalToLocal(global) ?? global;
  }

  /// Price, or a video mark when the coins do not reach.
  Widget _price(int cost) =>
      _p.coins >= cost ? Text('$cost') : const Icon(Icons.play_arrow_rounded);

  @override
  Widget build(BuildContext context) => Scaffold(
    backgroundColor: appStyle.backgroundTop,
    body: SceneView(
      scene: scenes[_level ~/ levelsPerChapter],
      child: SafeArea(
        child: Stack(
          key: _stackKey,
          children: [
            Column(
              children: [
                _hud(),
                Expanded(child: LayoutBuilder(builder: _play)),
                const MavBannerAd(),
              ],
            ),
            Positioned.fill(
              child: IgnorePointer(
                child: CustomPaint(
                  painter: EffectsPainter(
                    flights: _flights,
                    show: _show,
                    confetti: _confetti,
                    targetOf: _cellRect,
                    toLocal: _toLocal,
                    colors: const [
                      honeyLight,
                      GameColors.mint,
                      GameColors.sky,
                      GameColors.coral,
                      cream,
                    ],
                  ),
                ),
              ),
            ),
          ],
        ),
      ),
    ),
  );

  Widget _hud() => Padding(
    padding: const EdgeInsets.fromLTRB(12, 10, 12, 4),
    child: Row(
      children: [
        ChunkyIconButton(
          icon: Icons.arrow_back_rounded,
          tooltip: 'Back',
          size: 46,
          onPressed: () => Navigator.of(context).maybePop(),
        ),
        const SizedBox(width: 8),
        Expanded(
          child: Align(
            alignment: Alignment.centerLeft,
            child: FittedBox(
              fit: BoxFit.scaleDown,
              child: HudChip(child: Text('Level ${_level + 1}')),
            ),
          ),
        ),
        const SizedBox(width: 8),
        Flexible(child: CoinChip(_p.coins)),
        const SizedBox(width: 8),
        ChunkyIconButton(
          icon: Icons.question_mark_rounded,
          tooltip: 'How to play',
          size: 46,
          onPressed: _busy ? null : () => _dialog(() => showHelp(context)),
        ),
      ],
    ),
  );

  Widget _play(BuildContext context, BoxConstraints box) {
    const sideWidth = 60.0;
    final wheel = min(box.maxWidth - sideWidth * 2, box.maxHeight * 0.46);
    return Column(
      children: [
        Expanded(
          child: Padding(
            padding: const EdgeInsets.fromLTRB(12, 6, 12, 4),
            child: CrosswordView(
              key: _gridKey,
              game: _game,
              flights: _flights,
              show: _show,
              picking: _picking,
              onTapCell: _onTapCell,
            ),
          ),
        ),
        SizedBox(
          height: 40,
          child: _picking
              ? const _Pill(_Bubble('Tap a square to open it', GameColors.sky))
              : ValueListenableBuilder(
                  valueListenable: _bubble,
                  builder: (_, b, _) => b == null
                      ? const SizedBox()
                      : AnimatedBuilder(
                          animation: _shake,
                          child: _Pill(b),
                          builder: (_, child) => Transform.translate(
                            offset: Offset(
                              sin(_shake.value * pi * 6) *
                                  8 *
                                  (1 - _shake.value),
                              0,
                            ),
                            child: child,
                          ),
                        ),
                ),
        ),
        Padding(
          padding: const EdgeInsets.only(top: 4, bottom: 8),
          child: SizedBox(
            height: wheel,
            child: Row(
              children: [
                SizedBox(
                  width: sideWidth,
                  child: Column(
                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                    children: [
                      _jar(),
                      ChunkyIconButton(
                        key: _letterKey,
                        icon: Icons.lightbulb_rounded,
                        tooltip: 'Open a random letter',
                        size: 46,
                        color: GameColors.sun,
                        badge: _price(letterCost),
                        badgeColor: cream,
                        onPressed: _busy ? null : _letterHint,
                      ),
                    ],
                  ),
                ),
                Expanded(
                  child: Center(
                    child: SizedBox.square(
                      dimension: wheel,
                      child: LetterWheel(
                        key: ValueKey(_level),
                        letters: _game.letters.join(),
                        enabled: !_busy && !_picking,
                        onChanged: (w) => _bubble.value = w.isEmpty
                            ? null
                            : _Bubble(w.toUpperCase(), cream),
                        onWord: _onWord,
                        onShuffle: _shuffle,
                      ),
                    ),
                  ),
                ),
                Container(
                  width: sideWidth,
                  // Keeps the price badges clear of the screen edge.
                  padding: const EdgeInsets.only(right: 6),
                  child: Column(
                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                    children: [
                      ChunkyIconButton(
                        key: _pickKey,
                        icon: _picking
                            ? Icons.close_rounded
                            : Icons.ads_click_rounded,
                        tooltip: 'Open a square you pick',
                        size: 46,
                        color: GameColors.mint,
                        badge: _game.freePicks > 0
                            ? Text('${_game.freePicks}')
                            : _price(pickCost),
                        badgeColor: cream,
                        onPressed: _busy ? null : _onPickButton,
                      ),
                      ChunkyIconButton(
                        key: _rocketKey,
                        icon: Icons.rocket_launch_rounded,
                        tooltip: 'Open $rocketLetters letters',
                        size: 46,
                        color: GameColors.coral,
                        badge: _price(rocketCost),
                        badgeColor: cream,
                        onPressed: _busy ? null : _onRocketButton,
                      ),
                    ],
                  ),
                ),
              ],
            ),
          ),
        ),
      ],
    );
  }

  Widget _jar() => Semantics(
    button: true,
    label: 'Honey Jar',
    child: GestureDetector(
      key: const ValueKey('jar'),
      behavior: HitTestBehavior.opaque,
      onTap: _openJar,
      child: SizedBox(
        width: 54,
        height: 66,
        child: FittedBox(
          child: Column(
            children: [
              TweenAnimationBuilder<double>(
                tween: Tween(end: min(1, _p.honey / jarSize)),
                duration: const Duration(milliseconds: 500),
                builder: (_, fill, _) => CustomPaint(
                  size: const Size(44, 48),
                  painter: JarPainter(fill),
                ),
              ),
              OutlinedText(
                _p.jarFull ? 'FULL' : '${_p.honey}/$jarSize',
                size: 16,
                color: _p.jarFull ? GameColors.lime : Colors.white,
              ),
            ],
          ),
        ),
      ),
    ),
  );
}

class _Pill extends StatelessWidget {
  const _Pill(this.bubble);
  final _Bubble bubble;

  @override
  Widget build(BuildContext context) => Center(
    child: FittedBox(
      fit: BoxFit.scaleDown,
      child: Container(
        padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 3),
        decoration: BoxDecoration(
          color: bubble.color,
          borderRadius: BorderRadius.circular(20),
          border: Border.all(color: ink, width: 3),
          boxShadow: const [BoxShadow(color: ink, offset: Offset(0, 3))],
        ),
        child: Row(
          mainAxisSize: MainAxisSize.min,
          children: [
            if (bubble.icon != null) ...[
              Icon(bubble.icon, size: 20, color: honey),
              const SizedBox(width: 4),
            ],
            Text(
              bubble.text,
              style: const TextStyle(
                fontFamily: gameFont,
                fontWeight: FontWeight.w700,
                fontSize: 20,
                letterSpacing: 1,
                color: ink,
              ),
            ),
          ],
        ),
      ),
    ),
  );
}
