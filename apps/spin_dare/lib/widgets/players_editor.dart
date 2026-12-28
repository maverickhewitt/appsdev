import 'package:mav_ui/mav_ui.dart';
import 'package:material_ui/material_ui.dart';

import '../game/party.dart';
import '../services/progress.dart';
import '../theme.dart';
import 'common.dart';

/// Editable list of 2-10 names. The owner reads [PlayersEditorState.names].
class PlayersEditor extends StatefulWidget {
  const PlayersEditor({super.key});

  @override
  State<PlayersEditor> createState() => PlayersEditorState();
}

class PlayersEditorState extends State<PlayersEditor> {
  final _fields = <TextEditingController>[];

  List<String> get names => tidyNames([for (final f in _fields) f.text]);

  @override
  void initState() {
    super.initState();
    final p = Progress.instance;
    final start = p.hasPlayers ? p.playerNames : const ['', '', ''];
    _fields.addAll([for (final n in start) TextEditingController(text: n)]);
  }

  @override
  void dispose() {
    for (final f in _fields) {
      f.dispose();
    }
    super.dispose();
  }

  void _remove(int i) {
    final gone = _fields[i];
    setState(() => _fields.removeAt(i));
    // The field still uses it until the next frame.
    WidgetsBinding.instance.addPostFrameCallback((_) => gone.dispose());
  }

  @override
  Widget build(BuildContext context) => Column(
    children: [
      for (final (i, f) in _fields.indexed)
        Padding(
          key: ObjectKey(f),
          padding: const EdgeInsets.only(bottom: 10),
          child: Row(
            children: [
              Container(
                width: 34,
                height: 34,
                alignment: Alignment.center,
                decoration: BoxDecoration(
                  color: AppColors.people[i],
                  shape: BoxShape.circle,
                  border: Border.all(color: AppColors.ink, width: 3),
                ),
                child: Text(
                  '${i + 1}',
                  textScaler: TextScaler.noScaling,
                  style: const TextStyle(
                    color: AppColors.ink,
                    fontWeight: FontWeight.w700,
                    fontSize: 15,
                  ),
                ),
              ),
              const SizedBox(width: 10),
              Expanded(
                child: GameTextField(
                  controller: f,
                  hint: 'Player ${i + 1}',
                  maxLength: maxPlayerName,
                ),
              ),
              const SizedBox(width: 10),
              ChunkyIconButton(
                icon: Icons.close_rounded,
                size: 40,
                color: GameColors.coral,
                tooltip: 'Remove player ${i + 1}',
                onPressed: _fields.length > minPlayers
                    ? () => _remove(i)
                    : null,
              ),
            ],
          ),
        ),
      ChunkyButton(
        label: _fields.length < maxPlayers ? 'Add player' : '10 players, full!',
        icon: Icons.person_add_rounded,
        color: GameColors.mint,
        height: 46,
        fontSize: 18,
        onPressed: _fields.length < maxPlayers
            ? () => setState(() => _fields.add(TextEditingController()))
            : null,
      ),
    ],
  );
}
