import 'dart:math';

import 'package:mav_ui/mav_ui.dart';
import 'package:material_ui/material_ui.dart';

import '../game/daily.dart';
import '../game/picture.dart';
import '../services/progress.dart';
import '../theme.dart';
import '../widgets/art.dart';
import 'game_screen.dart';

const _months = [
  'January', 'February', 'March', 'April', 'May', 'June', //
  'July', 'August', 'September', 'October', 'November', 'December',
];

/// All pictures by size, and the calendar of solved Daily Pictures.
class GalleryScreen extends StatefulWidget {
  const GalleryScreen({super.key, this.page = 0});

  /// 0-2 = pack, 3 = daily.
  final int page;

  @override
  State<GalleryScreen> createState() => _GalleryScreenState();
}

class _GalleryScreenState extends State<GalleryScreen> {
  late int _page = widget.page;
  late DateTime _month;

  Progress get _p => Progress.instance;

  @override
  void initState() {
    super.initState();
    final now = Progress.clock();
    _month = DateTime(now.year, now.month);
  }

  Future<void> _play(Puzzle puzzle) async {
    await Navigator.of(
      context,
    ).push(MaterialPageRoute<void>(builder: (_) => GameScreen(puzzle: puzzle)));
    if (mounted) setState(() {});
  }

  /// Finished art, big. Only gallery pictures can be played again.
  Future<void> _view(Picture picture, int stars, {Puzzle? replay}) async {
    final again = await showGameDialog<bool>(
      context: context,
      title: picture.name,
      titleColor: GameColors.sun,
      dismissible: true,
      actions: (ctx) => [
        SizedBox.square(
          dimension: min(
            MediaQuery.sizeOf(ctx).width - 110,
            MediaQuery.sizeOf(ctx).height - 372,
          ),
          child: ArtFrame(painter: ArtPainter(picture), border: 8),
        ),
        Stars(stars, size: 34),
        if (replay != null)
          ChunkyButton(
            label: 'PLAY AGAIN',
            icon: Icons.replay_rounded,
            color: GameColors.mint,
            height: 50,
            fontSize: 20,
            onPressed: () => Navigator.of(ctx).pop(true),
          ),
        ChunkyButton(
          label: 'CLOSE',
          height: 50,
          fontSize: 20,
          onPressed: () => Navigator.of(ctx).pop(false),
        ),
      ],
    );
    if (again == true && mounted) _play(replay!);
  }

  @override
  Widget build(BuildContext context) => Scaffold(
    body: GameBackground(
      child: SafeArea(
        child: Column(
          children: [
            Padding(
              padding: const EdgeInsets.fromLTRB(14, 10, 14, 10),
              child: Row(
                children: [
                  ChunkyIconButton(
                    icon: Icons.arrow_back_rounded,
                    tooltip: 'Back',
                    size: 44,
                    onPressed: () => Navigator.of(context).pop(),
                  ),
                  const SizedBox(width: 12),
                  Expanded(
                    child: FittedBox(
                      fit: BoxFit.scaleDown,
                      alignment: Alignment.centerLeft,
                      child: OutlinedText(
                        _page < 3 ? packs[_page].name : 'Daily Pictures',
                        size: 32,
                        color: GameColors.sun,
                      ),
                    ),
                  ),
                ],
              ),
            ),
            Padding(
              padding: const EdgeInsets.symmetric(horizontal: 10),
              child: Row(
                children: [
                  for (var i = 0; i < 4; i++)
                    Expanded(child: _tab(i, i < 3 ? packs[i].label : 'Daily')),
                ],
              ),
            ),
            const SizedBox(height: 10),
            Expanded(child: _page < 3 ? _packPage(packs[_page]) : _dailyPage()),
          ],
        ),
      ),
    ),
  );

  Widget _tab(int i, String label) {
    final on = i == _page;
    return Semantics(
      button: true,
      selected: on,
      child: GestureDetector(
        behavior: HitTestBehavior.opaque,
        onTap: () => setState(() => _page = i),
        child: Container(
          height: 44,
          margin: const EdgeInsets.fromLTRB(3, 0, 3, 4),
          padding: const EdgeInsets.symmetric(horizontal: 4),
          alignment: Alignment.center,
          decoration: BoxDecoration(
            color: on ? Bloom.terracotta : Bloom.cream,
            borderRadius: BorderRadius.circular(14),
            border: Border.all(color: Bloom.ink, width: 3),
            boxShadow: const [
              BoxShadow(color: Bloom.ink, offset: Offset(0, 3)),
            ],
          ),
          child: FittedBox(
            fit: BoxFit.scaleDown,
            child: Text(
              label,
              style: const TextStyle(
                color: Bloom.ink,
                fontSize: 17,
                fontWeight: FontWeight.w700,
              ),
            ),
          ),
        ),
      ),
    );
  }

  // ---------------------------------------------------------------- packs

  Widget _packPage(Pack pack) {
    final missing = _p.missingFor(pack);
    return Column(
      children: [
        Padding(
          padding: const EdgeInsets.fromLTRB(16, 0, 16, 6),
          child: FittedBox(
            fit: BoxFit.scaleDown,
            child: Text(
              missing > 0
                  ? 'Solve $missing more '
                        '${packs[packs.indexOf(pack) - 1].label} '
                        '${missing == 1 ? 'picture' : 'pictures'} to open'
                  : '${_p.solvedIn(pack)} of ${pack.pictures.length} in bloom',
              style: const TextStyle(
                color: Bloom.ink,
                fontSize: 17,
                fontWeight: FontWeight.w700,
              ),
            ),
          ),
        ),
        Expanded(
          child: GridView.builder(
            key: PageStorageKey(pack.size),
            padding: const EdgeInsets.fromLTRB(14, 4, 14, 24),
            gridDelegate: const SliverGridDelegateWithMaxCrossAxisExtent(
              maxCrossAxisExtent: 130,
              mainAxisSpacing: 10,
              crossAxisSpacing: 12,
              childAspectRatio: .74,
            ),
            itemCount: pack.pictures.length,
            itemBuilder: (_, i) => _tile(pack.pictures[i], i + 1),
          ),
        ),
      ],
    );
  }

  Widget _tile(Picture picture, int number) {
    final puzzle = Puzzle.gallery(picture);
    final stars = _p.stars(picture);
    final open = _p.isOpen(picture);
    final game = stars == 0 ? _p.savedGame(puzzle) : null;
    final CustomPainter painter = stars > 0
        ? ArtPainter(picture)
        : game != null
        ? ProgressPainter(game)
        : BudPainter(locked: !open);
    return Semantics(
      button: open,
      label: stars > 0 ? picture.name : 'Picture $number',
      excludeSemantics: true,
      child: GestureDetector(
        behavior: HitTestBehavior.opaque,
        onTap: !open
            ? null
            : stars > 0
            ? () => _view(picture, stars, replay: puzzle)
            : () => _play(puzzle),
        child: Column(
          children: [
            ArtFrame(
              key: ValueKey('tile ${picture.name}'),
              painter: painter,
              color: open ? Bloom.cream : const Color(0xFFC3D3AE),
              child: open
                  ? null
                  : const Center(
                      child: Icon(
                        Icons.lock_rounded,
                        color: Bloom.ink,
                        size: 30,
                      ),
                    ),
            ),
            const SizedBox(height: 3),
            Expanded(
              child: FittedBox(
                fit: BoxFit.scaleDown,
                alignment: Alignment.topCenter,
                child: Column(
                  children: [
                    Text(
                      stars > 0
                          ? picture.name
                          : game != null
                          ? '#$number  growing'
                          : '#$number',
                      style: TextStyle(
                        color: open ? Bloom.ink : const Color(0xFF5F7A5B),
                        fontSize: 14,
                        height: 1.15,
                        fontWeight: FontWeight.w700,
                      ),
                    ),
                    if (stars > 0) Stars(stars, size: 16),
                  ],
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }

  // ---------------------------------------------------------------- daily

  Widget _dailyPage() {
    final today = Progress.clock();
    final thisMonth = DateTime(today.year, today.month);
    final done = _p.dayStars(today) > 0;
    final days = DateTime(_month.year, _month.month + 1, 0).day;
    final blanks = _month.weekday - 1; // Monday first
    final streak = _p.streak(today), solved = _p.daysSolved;
    return ListView(
      padding: const EdgeInsets.fromLTRB(16, 2, 16, 24),
      children: [
        GamePanel(
          padding: const EdgeInsets.fromLTRB(10, 10, 10, 12),
          child: Column(
            children: [
              Row(
                children: [
                  ChunkyIconButton(
                    icon: Icons.chevron_left_rounded,
                    tooltip: 'Month before',
                    size: 40,
                    color: GameColors.mint,
                    onPressed: () => setState(
                      () => _month = DateTime(_month.year, _month.month - 1),
                    ),
                  ),
                  Expanded(
                    child: FittedBox(
                      fit: BoxFit.scaleDown,
                      child: Text(
                        '${_months[_month.month - 1]} ${_month.year}',
                        style: const TextStyle(
                          fontSize: 20,
                          fontWeight: FontWeight.w700,
                        ),
                      ),
                    ),
                  ),
                  ChunkyIconButton(
                    icon: Icons.chevron_right_rounded,
                    tooltip: 'Month after',
                    size: 40,
                    color: GameColors.mint,
                    onPressed: _month.isBefore(thisMonth)
                        ? () => setState(
                            () => _month = DateTime(
                              _month.year,
                              _month.month + 1,
                            ),
                          )
                        : null,
                  ),
                ],
              ),
              const SizedBox(height: 8),
              GridView.count(
                crossAxisCount: 7,
                shrinkWrap: true,
                physics: const NeverScrollableScrollPhysics(),
                mainAxisSpacing: 5,
                crossAxisSpacing: 5,
                children: [
                  for (final d in const ['M', 'T', 'W', 'T', 'F', 'S', 'S'])
                    Center(
                      child: Text(
                        d,
                        style: const TextStyle(
                          color: Colors.white70,
                          fontWeight: FontWeight.w700,
                        ),
                      ),
                    ),
                  for (var i = 0; i < blanks; i++) const SizedBox(),
                  for (var d = 1; d <= days; d++)
                    _day(DateTime(_month.year, _month.month, d), today),
                ],
              ),
            ],
          ),
        ),
        const SizedBox(height: 18),
        Text(
          'Streak: $streak ${streak == 1 ? 'day' : 'days'}'
          '  ·  $solved ${solved == 1 ? 'bloom' : 'blooms'} grown',
          textAlign: TextAlign.center,
          style: const TextStyle(
            color: Bloom.ink,
            fontSize: 17,
            fontWeight: FontWeight.w700,
          ),
        ),
        const SizedBox(height: 10),
        if (done)
          const Text(
            'Today is done. A new picture grows tomorrow!',
            textAlign: TextAlign.center,
            style: TextStyle(
              color: Bloom.ink,
              fontSize: 16,
              fontWeight: FontWeight.w600,
            ),
          )
        else
          ChunkyButton(
            label: 'PLAY TODAY',
            icon: Icons.play_arrow_rounded,
            height: 56,
            onPressed: () => _play(Puzzle.daily(today)),
          ),
      ],
    );
  }

  Widget _day(DateTime day, DateTime today) {
    final stars = _p.dayStars(day);
    final isToday = dayNumber(day) == dayNumber(today);
    final future = dayNumber(day) > dayNumber(today);
    final picture = stars > 0 ? dailyPicture(day) : null;
    return GestureDetector(
      onTap: picture != null
          ? () => _view(picture, stars)
          : isToday
          ? () => _play(Puzzle.daily(day))
          : null,
      child: Container(
        clipBehavior: Clip.antiAlias,
        decoration: BoxDecoration(
          color: isToday
              ? Bloom.terracotta
              : Colors.white.withValues(alpha: future ? .06 : .16),
          borderRadius: BorderRadius.circular(9),
        ),
        foregroundDecoration: BoxDecoration(
          borderRadius: BorderRadius.circular(9),
          border: Border.all(
            color: isToday ? GameColors.sun : Bloom.ink,
            width: isToday ? 2.5 : 1.5,
          ),
        ),
        child: picture != null
            ? CustomPaint(painter: ArtPainter(picture))
            : Center(
                child: FittedBox(
                  fit: BoxFit.scaleDown,
                  child: Text(
                    '${day.day}',
                    style: TextStyle(
                      fontSize: 16,
                      fontWeight: FontWeight.w700,
                      color: isToday
                          ? Bloom.ink
                          : Colors.white.withValues(alpha: future ? .4 : .85),
                    ),
                  ),
                ),
              ),
      ),
    );
  }
}
