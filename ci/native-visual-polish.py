#!/usr/bin/env python3
"""Visual redesign pass for the native Unic Bevy UI."""
from pathlib import Path
import re

APP = Path("bevy/app/src/lib.rs")
if not APP.is_file():
    raise SystemExit(f"Native Rust source not found: {APP}")
src = APP.read_text(encoding="utf-8")


def replace_function(source: str, name: str, replacement: str) -> str:
    match = re.search(rf"(?m)^fn {re.escape(name)}\s*\(", source)
    if not match:
        raise SystemExit(f"Cannot find Rust function: {name}")
    next_fn = re.search(r"(?m)^fn [A-Za-z0-9_]+\s*\(", source[match.end():])
    end = match.end() + next_fn.start() if next_fn else len(source)
    return source[:match.start()] + replacement.rstrip() + "\n\n" + source[end:]


# Shared native vector icon primitives. These are rendered by Bevy UI itself and
# deliberately avoid Unicode pictograms that are absent from the bundled Roboto font.
icon_helpers = r'''
fn icon_bar(p: &mut ChildBuilder, left: f32, top: f32, width: f32, height: f32, color: Color) {
    p.spawn((
        Node {
            position_type: PositionType::Absolute,
            left: Val::Px(left),
            top: Val::Px(top),
            width: Val::Px(width),
            height: Val::Px(height),
            ..default()
        },
        BackgroundColor(color),
        BorderRadius::all(Val::Px((height.min(width) / 2.0).max(1.0))),
    ));
}

fn nav_icon(p: &mut ChildBuilder, tab: Tab, color: Color) {
    match tab {
        Tab::Schedule => {
            p.spawn((
                Node { width: Val::Px(22.), height: Val::Px(21.), border: UiRect::all(Val::Px(1.6)), ..default() },
                BorderColor(color),
                BorderRadius::all(Val::Px(5.)),
            )).with_children(|c| {
                icon_bar(c, 0., 6., 22., 1.5, color);
                for x in [5., 12.] {
                    c.spawn((Node { position_type: PositionType::Absolute, left: Val::Px(x), top: Val::Px(11.), width: Val::Px(3.), height: Val::Px(3.), ..default() }, BackgroundColor(color), BorderRadius::all(Val::Px(1.))));
                }
            });
        }
        Tab::Calls => {
            p.spawn((
                Node { width: Val::Px(21.), height: Val::Px(21.), border: UiRect::all(Val::Px(1.7)), ..default() },
                BorderColor(color),
                BorderRadius::all(Val::Px(12.)),
            )).with_children(|c| {
                icon_bar(c, 9.5, 4., 1.8, 7., color);
                icon_bar(c, 9.5, 9.5, 6., 1.8, color);
            });
        }
        Tab::Exams => {
            p.spawn((
                Node { width: Val::Px(17.), height: Val::Px(21.), border: UiRect::all(Val::Px(1.6)), ..default() },
                BorderColor(color),
                BorderRadius::all(Val::Px(4.)),
            )).with_children(|c| {
                icon_bar(c, 4., 6., 9., 1.5, color);
                icon_bar(c, 4., 10., 9., 1.5, color);
                icon_bar(c, 4., 14., 6., 1.5, color);
            });
        }
        Tab::Profile => {
            p.spawn(Node { width: Val::Px(24.), height: Val::Px(22.), flex_direction: FlexDirection::Column, align_items: AlignItems::Center, justify_content: JustifyContent::Center, row_gap: Val::Px(2.), ..default() })
                .with_children(|c| {
                    c.spawn((Node { width: Val::Px(7.), height: Val::Px(7.), ..default() }, BackgroundColor(color), BorderRadius::all(Val::Px(5.))));
                    c.spawn((Node { width: Val::Px(17.), height: Val::Px(9.), border: UiRect::all(Val::Px(1.6)), ..default() }, BorderColor(color), BorderRadius::all(Val::Px(7.))));
                });
        }
        Tab::Feedback => {}
    }
}

fn search_icon(p: &mut ChildBuilder, color: Color) {
    p.spawn((Node { width: Val::Px(22.), height: Val::Px(22.), ..default() }, Tap(Action::FocusInput(InputField::GroupSearch)))).with_children(|c| {
        c.spawn((Node { position_type: PositionType::Absolute, left: Val::Px(1.), top: Val::Px(1.), width: Val::Px(14.), height: Val::Px(14.), border: UiRect::all(Val::Px(1.8)), ..default() }, BorderColor(color), BorderRadius::all(Val::Px(9.))));
        c.spawn((Node { position_type: PositionType::Absolute, left: Val::Px(14.), top: Val::Px(14.), width: Val::Px(7.), height: Val::Px(1.8), ..default() }, BackgroundColor(color), BorderRadius::all(Val::Px(2.))));
    });
}
'''

# Install helpers once, immediately before the bottom navigation function.
if "fn nav_icon(" not in src:
    anchor = "fn tab_bar(p: &mut ChildBuilder, f: &Fonts, st: &AppState) {"
    if anchor not in src:
        raise SystemExit("Cannot find tab_bar insertion point")
    src = src.replace(anchor, icon_helpers + "\n" + anchor, 1)

new_tab_bar = r'''fn tab_bar(p: &mut ChildBuilder, f: &Fonts, st: &AppState) {
    // Floating navigation surface: clear separation from content and larger touch targets.
    p.spawn((
        Node {
            flex_direction: FlexDirection::Column,
            margin: UiRect::new(Val::Px(12.), Val::Px(12.), Val::Px(0.), Val::Px(8.)),
            padding: UiRect::new(Val::Px(8.), Val::Px(8.), Val::Px(8.), Val::Px(8.)),
            border: UiRect::all(Val::Px(1.)),
            ..default()
        },
        BackgroundColor(Color::srgba(0.035, 0.055, 0.105, 0.98)),
        BorderColor(Color::srgba(0.38, 0.53, 0.76, 0.22)),
        BorderRadius::all(Val::Px(22.)),
    )).with_children(|c| {
        c.spawn(Node { flex_direction: FlexDirection::Row, column_gap: Val::Px(3.), ..default() })
            .with_children(|c| {
                for (tab, label) in [
                    (Tab::Schedule, "Расписание"),
                    (Tab::Calls, "Звонки"),
                    (Tab::Exams, "Зачёты"),
                    (Tab::Profile, "Профиль"),
                ] {
                    let on = st.tab == tab || (tab == Tab::Profile && st.tab == Tab::Feedback);
                    let tint = if on { SKY } else { MUTED };
                    c.spawn((
                        Node {
                            flex_direction: FlexDirection::Column,
                            flex_grow: 1.0,
                            flex_basis: Val::Px(0.),
                            align_items: AlignItems::Center,
                            justify_content: JustifyContent::Center,
                            row_gap: Val::Px(4.),
                            padding: UiRect::axes(Val::Px(2.), Val::Px(3.)),
                            min_height: Val::Px(54.),
                            ..default()
                        },
                        Tap(Action::Tab(tab)),
                    )).with_children(|c| {
                        c.spawn((
                            Node { width: Val::Px(42.), height: Val::Px(29.), justify_content: JustifyContent::Center, align_items: AlignItems::Center, ..default() },
                            BackgroundColor(if on { Color::srgba(0.20, 0.43, 0.76, 0.28) } else { Color::NONE }),
                            BorderRadius::all(Val::Px(12.)),
                        )).with_children(|c| nav_icon(c, tab, tint));
                        t(c, f, label, 10.5, if on { TEXT } else { MUTED }, on);
                        c.spawn((
                            Node { width: Val::Px(if on { 14. } else { 4. }), height: Val::Px(3.), ..default() },
                            BackgroundColor(if on { GOLD } else { Color::NONE }),
                            BorderRadius::all(Val::Px(2.)),
                        ));
                    });
                }
            });
    });
}'''
src = replace_function(src, "tab_bar", new_tab_bar)

new_picker = r'''fn build_picker(root: &mut ChildBuilder, f: &Fonts, st: &AppState) {
    // Language stream is a distinct step with larger, accessible selection cards.
    if let Some(pending) = &st.picker_pending {
        root.spawn(Node { flex_direction: FlexDirection::Column, padding: UiRect::new(Val::Px(18.), Val::Px(18.), Val::Px(18.), Val::Px(10.)), row_gap: Val::Px(7.), ..default() })
            .with_children(|c| {
                t(c, f, "UNIC  /  БТЭУ ПК", 10.5, SKY, true);
                t(c, f, "Язык занятий", 26.0, TEXT, true);
                t(c, f, format!("Группа {} · выберите один поток", pending), 13.0, MUTED, false);
            });
        scroll_area(root, st).with_children(|c| {
            if let Some(g) = st.data.groups.get(pending) {
                for code in &g.languages {
                    let label = st.data.lang_label(code);
                    let badge = code.chars().take(2).collect::<String>().to_uppercase();
                    c.spawn((
                        Node { width: Val::Percent(100.), min_height: Val::Px(76.), flex_direction: FlexDirection::Row, align_items: AlignItems::Center, column_gap: Val::Px(13.), padding: UiRect::all(Val::Px(14.)), margin: UiRect::bottom(Val::Px(9.)), border: UiRect::all(Val::Px(1.)), ..default() },
                        BackgroundColor(CARD),
                        BorderColor(Color::srgba(0.38, 0.53, 0.76, 0.22)),
                        BorderRadius::all(Val::Px(17.)),
                        Tap(Action::PickLang(Some(code.clone()))),
                        InScroll,
                    )).with_children(|c| {
                        c.spawn((Node { width: Val::Px(42.), height: Val::Px(42.), justify_content: JustifyContent::Center, align_items: AlignItems::Center, ..default() }, BackgroundColor(Color::srgba(0.19, 0.38, 0.66, 0.30)), BorderRadius::all(Val::Px(13.))))
                            .with_children(|c| t(c, f, badge.clone(), 13.0, SKY, true));
                        c.spawn(Node { flex_direction: FlexDirection::Column, flex_grow: 1.0, flex_basis: Val::Px(0.), row_gap: Val::Px(4.), ..default() }).with_children(|c| {
                            t(c, f, label.clone(), 16.0, TEXT, true);
                            t(c, f, "Показывать занятия выбранного потока", 11.5, MUTED, false);
                        });
                        t(c, f, "ВЫБРАТЬ", 9.5, SKY, true);
                    });
                }
            }
            c.spawn((
                Node { width: Val::Percent(100.), min_height: Val::Px(66.), flex_direction: FlexDirection::Row, align_items: AlignItems::Center, column_gap: Val::Px(12.), padding: UiRect::all(Val::Px(14.)), border: UiRect::all(Val::Px(1.)), ..default() },
                BackgroundColor(Color::srgba(0.10, 0.14, 0.22, 0.92)),
                BorderColor(Color::srgba(0.55, 0.62, 0.76, 0.16)),
                BorderRadius::all(Val::Px(17.)),
                Tap(Action::PickLang(None)),
                InScroll,
            )).with_children(|c| {
                c.spawn((Node { width: Val::Px(38.), height: Val::Px(38.), justify_content: JustifyContent::Center, align_items: AlignItems::Center, ..default() }, BackgroundColor(CHIP), BorderRadius::all(Val::Px(12.))))
                    .with_children(|c| t(c, f, "—", 19.0, MUTED, true));
                c.spawn(Node { flex_direction: FlexDirection::Column, flex_grow: 1.0, flex_basis: Val::Px(0.), row_gap: Val::Px(3.), ..default() }).with_children(|c| {
                    t(c, f, "Без языкового потока", 15.0, TEXT, true);
                    t(c, f, "Не фильтровать пары по языку", 11.5, MUTED, false);
                });
                t(c, f, "ВЫБРАТЬ", 9.5, MUTED, true);
            });
        });
        return;
    }

    // Picker header: concise brand line, clear hierarchy and a visible exit when changing group.
    root.spawn(Node { flex_direction: FlexDirection::Column, padding: UiRect::new(Val::Px(18.), Val::Px(18.), Val::Px(18.), Val::Px(9.)), row_gap: Val::Px(6.), ..default() })
        .with_children(|c| {
            c.spawn(Node { flex_direction: FlexDirection::Row, align_items: AlignItems::Center, column_gap: Val::Px(8.), ..default() }).with_children(|c| {
                c.spawn((Node { width: Val::Px(27.), height: Val::Px(27.), justify_content: JustifyContent::Center, align_items: AlignItems::Center, ..default() }, BackgroundColor(Color::srgba(0.20, 0.43, 0.76, 0.28)), BorderRadius::all(Val::Px(9.))))
                    .with_children(|c| t(c, f, "U", 15.0, SKY, true));
                t(c, f, "UNIC  ·  БТЭУ ПК", 10.5, SKY, true);
                if st.group.is_some() {
                    btn(c, f, "Отмена", Action::ClosePicker, CHIP, MUTED, false, false);
                }
            });
            t(c, f, "Выберите свою группу", 25.0, TEXT, true);
            t(c, f, "Расписание будет настроено под ваш факультет и поток", 12.5, MUTED, false);
        });

    // Search field with an actual vector icon instead of an unsupported font glyph.
    root.spawn((
        Node { width: Val::Percent(100.), min_height: Val::Px(58.), flex_direction: FlexDirection::Row, align_items: AlignItems::Center, column_gap: Val::Px(12.), padding: UiRect::axes(Val::Px(14.), Val::Px(10.)), margin: UiRect::new(Val::Px(16.), Val::Px(16.), Val::Px(5.), Val::Px(9.)), border: UiRect::all(Val::Px(1.)), ..default() },
        BackgroundColor(if st.focused_input == Some(InputField::GroupSearch) { CARD_HI } else { CARD }),
        BorderColor(if st.focused_input == Some(InputField::GroupSearch) { Color::srgba(0.38, 0.66, 0.96, 0.62) } else { Color::srgba(0.38, 0.53, 0.76, 0.22) }),
        BorderRadius::all(Val::Px(17.)),
    )).with_children(|c| {
        search_icon(c, SKY);
        c.spawn((Node { flex_direction: FlexDirection::Column, flex_grow: 1.0, flex_basis: Val::Px(0.), row_gap: Val::Px(3.), ..default() }, Tap(Action::FocusInput(InputField::GroupSearch)))).with_children(|c| {
            t(c, f, "ПОИСК ГРУППЫ", 9.5, MUTED, true);
            t(c, f, if st.group_query.is_empty() { "Введите код, например П-11".into() } else { st.group_query.clone() }, 14.0, TEXT, false);
        });
        if !st.group_query.is_empty() {
            btn(c, f, "Очистить", Action::ClearGroupSearch, CHIP, SKY, false, false);
        }
    });

    // Faculty switcher: segmented control with three equal hit areas.
    root.spawn((Node { flex_direction: FlexDirection::Row, column_gap: Val::Px(5.), padding: UiRect::all(Val::Px(5.)), margin: UiRect::new(Val::Px(16.), Val::Px(16.), Val::Px(0.), Val::Px(7.)), border: UiRect::all(Val::Px(1.)), ..default() }, BackgroundColor(Color::srgba(0.05, 0.075, 0.13, 0.94)), BorderColor(Color::srgba(0.38, 0.53, 0.76, 0.15)), BorderRadius::all(Val::Px(15.))))
        .with_children(|c| {
            for (i, label) in std::iter::once((2usize, "Все".to_owned())).chain(st.data.faculties.iter().enumerate().map(|(i, fac)| (i, fac.short.clone()))) {
                let on = st.picker_faculty == i;
                c.spawn((Node { flex_grow: 1.0, flex_basis: Val::Px(0.), min_height: Val::Px(38.), justify_content: JustifyContent::Center, align_items: AlignItems::Center, padding: UiRect::axes(Val::Px(5.), Val::Px(7.)), ..default() }, BackgroundColor(if on { Color::srgba(0.19, 0.42, 0.76, 0.45) } else { Color::NONE }), BorderRadius::all(Val::Px(11.)), Tap(Action::PickFaculty(i))))
                    .with_children(|c| t(c, f, label.clone(), 12.0, if on { TEXT } else { MUTED }, on));
            }
        });

    let query = st.group_query.trim().to_lowercase();
    let mut groups: Vec<(String, u32, String, String)> = Vec::new();
    for (faculty_index, faculty) in st.data.faculties.iter().enumerate() {
        if query.is_empty() && st.picker_faculty != st.data.faculties.len() && st.picker_faculty != faculty_index {
            continue;
        }
        for name in &faculty.groups {
            if !query.is_empty() && !name.to_lowercase().contains(&query) { continue; }
            let course = st.data.groups.get(name).map(|g| g.course).unwrap_or(0);
            groups.push((faculty.short.clone(), course, name.clone(), faculty.name.clone()));
        }
    }
    groups.sort_by(|a, b| a.0.cmp(&b.0).then(a.1.cmp(&b.1)).then(a.2.cmp(&b.2)));

    scroll_area(root, st).with_children(|c| {
        holiday_banner(c, f, st, true);
        let count = groups.len();
        let heading = if !query.is_empty() { format!("Найдено групп · {}", count) }
            else if st.picker_faculty == st.data.faculties.len() { format!("Все факультеты · {} групп", count) }
            else { format!("Доступные группы · {}", count) };
        t(c, f, heading, 12.0, MUTED, true);
        if groups.is_empty() {
            info_card(c, f, "Группы не найдены", "Проверьте код группы или переключите факультет.");
        }
        let mut i = 0;
        while i < groups.len() {
            let section = (groups[i].0.clone(), groups[i].1);
            let mut j = i + 1;
            while j < groups.len() && (groups[j].0.clone(), groups[j].1) == section { j += 1; }
            c.spawn(Node { flex_direction: FlexDirection::Row, align_items: AlignItems::Center, justify_content: JustifyContent::SpaceBetween, margin: UiRect::new(Val::Px(0.), Val::Px(0.), Val::Px(17.), Val::Px(8.)), ..default() })
                .with_children(|c| {
                    t(c, f, format!("{}  ·  {} КУРС", section.0.to_uppercase(), section.1), 10.5, SKY, true);
                    t(c, f, format!("{}", j - i), 10.5, MUTED, false);
                });
            for (_, _, name, faculty_name) in &groups[i..j] {
                let selected = st.group.as_deref() == Some(name.as_str());
                c.spawn((
                    Node { width: Val::Percent(100.), min_height: Val::Px(66.), flex_direction: FlexDirection::Row, align_items: AlignItems::Center, column_gap: Val::Px(12.), padding: UiRect::axes(Val::Px(13.), Val::Px(11.)), margin: UiRect::bottom(Val::Px(8.)), border: UiRect::all(Val::Px(1.)), ..default() },
                    BackgroundColor(if selected { Color::srgba(0.12, 0.25, 0.44, 0.98) } else { Color::srgba(0.055, 0.083, 0.145, 0.98) }),
                    BorderColor(if selected { Color::srgba(0.35, 0.66, 0.98, 0.62) } else { Color::srgba(0.38, 0.53, 0.76, 0.20) }),
                    BorderRadius::all(Val::Px(16.)),
                    Tap(Action::PickGroup(name.clone())),
                    InScroll,
                )).with_children(|c| {
                    c.spawn((Node { width: Val::Px(40.), height: Val::Px(40.), justify_content: JustifyContent::Center, align_items: AlignItems::Center, ..default() }, BackgroundColor(if selected { Color::srgba(0.20, 0.46, 0.80, 0.40) } else { CHIP }), BorderRadius::all(Val::Px(12.))))
                        .with_children(|c| t(c, f, section.0.chars().take(3).collect::<String>(), 10.0, if selected { SKY } else { MUTED }, true));
                    c.spawn(Node { flex_direction: FlexDirection::Column, flex_grow: 1.0, flex_basis: Val::Px(0.), row_gap: Val::Px(4.), ..default() }).with_children(|c| {
                        t(c, f, name.clone(), 16.0, TEXT, true);
                        t(c, f, faculty_name.clone(), 10.5, MUTED, false);
                    });
                    if selected { t(c, f, "ВЫБРАНА", 9.0, SKY, true); }
                });
            }
            i = j;
        }
        c.spawn(Node { padding: UiRect::new(Val::Px(2.), Val::Px(2.), Val::Px(13.), Val::Px(24.)), ..default() })
            .with_children(|c| t(c, f, "UNIC · неофициальное приложение БТЭУ ПК", 10.5, MUTED, false));
    });
}'''
src = replace_function(src, "build_picker", new_picker)

# Improve shared surfaces so the rest of the app uses the same outlined, layered visual language.
src = src.replace(
    """            padding: UiRect::axes(Val::Px(14.), Val::Px(10.)),
            justify_content: JustifyContent::Center,""",
    """            padding: UiRect::axes(Val::Px(14.), Val::Px(10.)),
            min_height: Val::Px(42.),
            border: UiRect::all(Val::Px(1.)),
            justify_content: JustifyContent::Center,""",
    1,
)
src = src.replace(
    """        BackgroundColor(bg),
        BorderRadius::all(Val::Px(12.)),
        Tap(a),""",
    """        BackgroundColor(bg),
        BorderColor(Color::srgba(0.42, 0.57, 0.80, 0.19)),
        BorderRadius::all(Val::Px(13.)),
        Tap(a),""",
    1,
)

src = src.replace(
    """        Node { flex_direction: FlexDirection::Column, row_gap: Val::Px(4.), padding: UiRect::all(Val::Px(16.)), margin: UiRect::bottom(Val::Px(10.)), ..default() },
        BackgroundColor(CARD),
        BorderRadius::all(Val::Px(16.)),""",
    """        Node { flex_direction: FlexDirection::Column, row_gap: Val::Px(5.), padding: UiRect::all(Val::Px(16.)), margin: UiRect::bottom(Val::Px(10.)), border: UiRect::all(Val::Px(1.)), ..default() },
        BackgroundColor(CARD),
        BorderColor(Color::srgba(0.38, 0.53, 0.76, 0.20)),
        BorderRadius::all(Val::Px(17.)),""",
    1,
)

src = src.replace(
    """            padding: UiRect::all(Val::Px(12.)),
            margin: UiRect::bottom(Val::Px(10.)),
            ..default()
        },
        BackgroundColor(if now { CARD_HI } else { CARD }),
        BorderRadius::all(Val::Px(16.)),""",
    """            padding: UiRect::all(Val::Px(14.)),
            margin: UiRect::bottom(Val::Px(10.)),
            border: UiRect::all(Val::Px(1.)),
            ..default()
        },
        BackgroundColor(if now { Color::srgba(0.10, 0.22, 0.34, 0.98) } else { CARD }),
        BorderColor(if now { Color::srgba(0.28, 0.78, 0.58, 0.42) } else { Color::srgba(0.38, 0.53, 0.76, 0.20) }),
        BorderRadius::all(Val::Px(18.)),""",
    1,
)

src = src.replace(
    """        Node { flex_direction: FlexDirection::Row, column_gap: Val::Px(10.), padding: UiRect::all(Val::Px(12.)), margin: UiRect::bottom(Val::Px(8.)), ..default() },
        BackgroundColor(if active { CARD_HI } else { CARD }),
        BorderRadius::all(Val::Px(17.)),""",
    """        Node { flex_direction: FlexDirection::Row, column_gap: Val::Px(11.), padding: UiRect::all(Val::Px(13.)), margin: UiRect::bottom(Val::Px(8.)), border: UiRect::all(Val::Px(1.)), ..default() },
        BackgroundColor(if active { Color::srgba(0.10, 0.22, 0.34, 0.98) } else { CARD }),
        BorderColor(if active { Color::srgba(0.28, 0.78, 0.58, 0.42) } else { Color::srgba(0.38, 0.53, 0.76, 0.20) }),
        BorderRadius::all(Val::Px(18.)),""",
    1,
)

src = src.replace(
    """        Node { flex_direction: FlexDirection::Column, row_gap: Val::Px(7.), padding: UiRect::all(Val::Px(12.)), margin: UiRect::bottom(Val::Px(8.)), ..default() },
        BackgroundColor(if today { CARD_HI } else { CARD }),
        BorderRadius::all(Val::Px(16.)),""",
    """        Node { flex_direction: FlexDirection::Column, row_gap: Val::Px(8.), padding: UiRect::all(Val::Px(13.)), margin: UiRect::bottom(Val::Px(8.)), border: UiRect::all(Val::Px(1.)), ..default() },
        BackgroundColor(if today { Color::srgba(0.10, 0.20, 0.34, 0.98) } else { CARD }),
        BorderColor(if today { Color::srgba(0.35, 0.63, 0.94, 0.40) } else { Color::srgba(0.38, 0.53, 0.76, 0.20) }),
        BorderRadius::all(Val::Px(17.)),""",
    1,
)

# Replace remaining unsupported pictograms in high-visibility controls with text labels.
src = src.replace('t(c, f, "✦", 14.0, GOLD, true);', 't(c, f, "UNIC", 9.0, GOLD, true);', 1)
src = src.replace('btn(c, f, "▦  Дата", Action::OpenCalendar, CHIP, GOLD, false, false);', 'btn(c, f, "Выбрать дату", Action::OpenCalendar, CHIP, GOLD, false, false);', 1)
src = src.replace('btn(c, f, "▦  Неделя", Action::OpenWeek, CARD, SKY, true, true);', 'btn(c, f, "Неделя", Action::OpenWeek, CARD, SKY, true, true);', 1)
src = src.replace('btn(c, f, "◷  Звонки", Action::Tab(Tab::Calls), CARD, GOLD, true, true);', 'btn(c, f, "Звонки", Action::Tab(Tab::Calls), CARD, GOLD, true, true);', 1)
src = src.replace('t(c, f, "❄", 22.0, ICE, true);', 't(c, f, "WINTER", 9.0, ICE, true);', 1)

APP.write_text(src, encoding="utf-8", newline="\n")
print("Native visual polish applied: vector bottom-nav icons, floating nav surface, redesigned group/language picker, outlined cards and consistent controls.")
