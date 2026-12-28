import 'package:mav_ui/mav_ui.dart';
import 'package:material_ui/material_ui.dart';

import '../game/wheel.dart';
import '../services/progress.dart';
import '../theme.dart';
import '../widgets/common.dart';

/// Edits a wheel. Presets and the starter are saved as a new custom wheel.
class WheelEditorScreen extends StatefulWidget {
  const WheelEditorScreen({super.key, required this.wheel});
  final Wheel wheel;

  @override
  State<WheelEditorScreen> createState() => _WheelEditorScreenState();
}

class _Row {
  _Row(String label, this.color) : text = TextEditingController(text: label);
  final TextEditingController text;
  int? color;
}

class _WheelEditorScreenState extends State<WheelEditorScreen> {
  late final _name = TextEditingController(text: widget.wheel.name);
  late final _rows = [
    for (final s in widget.wheel.slices) _Row(s.label, s.color),
  ];
  final _scroll = ScrollController();
  bool _dirty = false;

  bool get _isNew =>
      widget.wheel.isPreset || widget.wheel.id == customStarter.id;

  @override
  void dispose() {
    _name.dispose();
    _scroll.dispose();
    for (final r in _rows) {
      r.text.dispose();
    }
    super.dispose();
  }

  void _add() {
    setState(() {
      _dirty = true;
      _rows.add(_Row('', null));
    });
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (_scroll.hasClients) {
        _scroll.animateTo(
          _scroll.position.maxScrollExtent,
          duration: const Duration(milliseconds: 250),
          curve: Curves.easeOut,
        );
      }
    });
  }

  void _remove(_Row r) {
    setState(() {
      _dirty = true;
      _rows.remove(r);
    });
    WidgetsBinding.instance.addPostFrameCallback((_) => r.text.dispose());
  }

  void _save() {
    final slices = [
      for (final r in _rows)
        WheelSlice(cleanLabel(r.text.text, maxLabel), color: r.color),
    ];
    if (slices.any((s) => s.label.isEmpty)) {
      showSnack(context, 'Give every slice a name, or delete the empty ones.');
      return;
    }
    final p = Progress.instance;
    if (_isNew && p.savedWheels.length >= maxSavedWheels) {
      showSnack(context, 'You have $maxSavedWheels wheels. Delete one first.');
      return;
    }
    final name = cleanLabel(_name.text, maxWheelName);
    p.saveWheel(
      Wheel(
        id: _isNew
            ? 'w${DateTime.now().microsecondsSinceEpoch}'
            : widget.wheel.id,
        name: name.isEmpty ? 'My wheel' : name,
        slices: slices,
      ),
    );
    Navigator.of(context).pop(true);
  }

  Future<void> _leave() async {
    final drop = await showPartyDialog<bool>(
      context: context,
      icon: Icons.edit_off_rounded,
      iconColor: GameColors.peach,
      title: 'LEAVE EDITOR?',
      message: 'Your changes are not saved yet.',
      dismissible: true,
      actions: (ctx) => [
        ChunkyButton(
          label: 'Keep editing',
          color: GameColors.lime,
          height: 54,
          fontSize: 20,
          onPressed: () => Navigator.of(ctx).pop(false),
        ),
        ChunkyButton(
          label: 'Discard changes',
          color: GameColors.coral,
          height: 50,
          fontSize: 20,
          onPressed: () => Navigator.of(ctx).pop(true),
        ),
      ],
    );
    if (drop == true && mounted) Navigator.of(context).pop(false);
  }

  Color _colorOf(int i) => Color(
    _rows[i].color == null
        ? Progress.instance.theme.colorFor(i, _rows.length)
        : sliceColors[_rows[i].color!],
  );

  Future<void> _pickColor(_Row row) async {
    FocusScope.of(context).unfocus();
    // -1 = back to the theme color.
    final pick = await showPartyDialog<int>(
      context: context,
      title: 'SLICE COLOR',
      titleColor: GameColors.sun,
      dismissible: true,
      actions: (ctx) => [
        Wrap(
          alignment: WrapAlignment.center,
          spacing: 10,
          runSpacing: 10,
          children: [
            for (final (i, c) in sliceColors.indexed)
              Semantics(
                button: true,
                label: 'Color ${i + 1}',
                child: GestureDetector(
                  onTap: () => Navigator.of(ctx).pop(i),
                  child: Container(
                    key: ValueKey('swatch$i'),
                    width: 44,
                    height: 44,
                    decoration: BoxDecoration(
                      color: Color(c),
                      shape: BoxShape.circle,
                      border: Border.all(
                        color: row.color == i ? Colors.white : AppColors.ink,
                        width: 4,
                      ),
                    ),
                  ),
                ),
              ),
          ],
        ),
        const SizedBox(height: 4),
        ChunkyButton(
          label: 'Theme color',
          icon: Icons.palette_rounded,
          color: GameColors.lilac,
          height: 48,
          fontSize: 19,
          onPressed: () => Navigator.of(ctx).pop(-1),
        ),
      ],
    );
    if (pick == null || !mounted) return;
    setState(() {
      _dirty = true;
      row.color = pick < 0 ? null : pick;
    });
  }

  Widget _sliceRow(int i) {
    final r = _rows[i];
    return Padding(
      key: ObjectKey(r),
      padding: const EdgeInsets.fromLTRB(14, 0, 14, 12),
      child: Row(
        children: [
          ReorderableDragStartListener(
            index: i,
            child: Semantics(
              label: 'Drag to reorder',
              child: const SizedBox(
                width: 34,
                height: 46,
                child: Icon(Icons.drag_indicator_rounded, size: 28),
              ),
            ),
          ),
          Semantics(
            button: true,
            label: 'Slice color',
            child: GestureDetector(
              behavior: HitTestBehavior.opaque,
              onTap: () => _pickColor(r),
              child: Padding(
                padding: const EdgeInsets.fromLTRB(2, 6, 8, 6),
                child: Container(
                  key: ValueKey('color$i'),
                  width: 36,
                  height: 36,
                  decoration: BoxDecoration(
                    color: _colorOf(i),
                    shape: BoxShape.circle,
                    border: Border.all(color: AppColors.ink, width: 3),
                  ),
                ),
              ),
            ),
          ),
          Expanded(
            child: GameTextField(
              controller: r.text,
              hint: 'Slice ${i + 1}',
              maxLength: maxLabel,
              onChanged: (_) => _touch(),
            ),
          ),
          const SizedBox(width: 8),
          ChunkyIconButton(
            icon: Icons.close_rounded,
            size: 40,
            color: GameColors.coral,
            tooltip: 'Delete slice ${i + 1}',
            onPressed: _rows.length > minSlices ? () => _remove(r) : null,
          ),
        ],
      ),
    );
  }

  void _touch() {
    if (!_dirty) setState(() => _dirty = true);
  }

  @override
  Widget build(BuildContext context) => PopScope(
    canPop: !_dirty,
    onPopInvokedWithResult: (didPop, _) {
      if (!didPop) _leave();
    },
    child: Scaffold(
      body: CarnivalBackground(
        child: SafeArea(
          child: Column(
            children: [
              ScreenHeader(
                title: 'Edit Wheel',
                actions: [HudChip(child: Text('${_rows.length}/$maxSlices'))],
              ),
              Padding(
                padding: const EdgeInsets.fromLTRB(18, 6, 18, 14),
                child: GameTextField(
                  controller: _name,
                  hint: 'Wheel name',
                  maxLength: maxWheelName,
                  fontSize: 21,
                  onChanged: (_) => _touch(),
                ),
              ),
              Expanded(
                child: ReorderableListView.builder(
                  scrollController: _scroll,
                  buildDefaultDragHandles: false,
                  proxyDecorator: (child, _, _) =>
                      Material(type: MaterialType.transparency, child: child),
                  itemCount: _rows.length,
                  onReorderItem: (from, to) => setState(() {
                    _dirty = true;
                    _rows.insert(to, _rows.removeAt(from));
                  }),
                  itemBuilder: (_, i) => _sliceRow(i),
                ),
              ),
              Padding(
                padding: const EdgeInsets.fromLTRB(18, 8, 18, 12),
                child: Row(
                  children: [
                    Expanded(
                      child: ChunkyButton(
                        label: 'Add slice',
                        color: GameColors.mint,
                        height: 54,
                        fontSize: 19,
                        onPressed: _rows.length < maxSlices ? _add : null,
                      ),
                    ),
                    const SizedBox(width: 12),
                    Expanded(
                      child: ChunkyButton(
                        label: 'Save',
                        icon: Icons.check_rounded,
                        color: GameColors.lime,
                        height: 54,
                        fontSize: 22,
                        onPressed: _save,
                      ),
                    ),
                  ],
                ),
              ),
            ],
          ),
        ),
      ),
    ),
  );
}
