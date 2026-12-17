use app_core::MAX_POST_IMAGES;
use rune::{
    Color, Cursor, El, FileDialogOptions, SurfaceFit, Tx, col, el, icon,
    row, text,
};
use rune_kit::{Button, ControlSize, Field, TextArea, TextInput};

use crate::state::AppState;
use crate::theme::{
    ICON_CHEVRON_LEFT, ICON_CHEVRON_RIGHT, ICON_IMAGE_PLUS, ICON_X, NagiTheme,
};

pub fn view(s: &AppState, theme: &NagiTheme) -> El {
    let k = &theme.kit;
    let c = &k.c;
    let count = s.create_photos.len();

    let mut photo_section = col().w_full().gap(12.0).child(
        row()
            .w_full()
            .justify_between()
            .items_center()
            .child(text("Photos").font(k.ty.ui_medium).color(c.text_base))
            .child(
                text(format!("{count} / {MAX_POST_IMAGES}"))
                    .font(k.ty.small)
                    .color(theme.subtle_text),
            ),
    );

    if !s.create_photos.is_empty() {
        let mut strip = row()
            .key("create-photo-strip")
            .w_full()
            .gap(10.0)
            .pb(4.0)
            .scroll_x();

        for (i, photo) in s.create_photos.iter().enumerate() {
            let mut preview_box = el()
                .size(164.0, 164.0)
                .radius(10.0)
                .clip_rounded(10.0)
                .fill(theme.photo_mat)
                .border(1.0, theme.card_border);

            if let Some(img) = &photo.preview {
                preview_box = preview_box.pixels_fit(img.pixels(), SurfaceFit::Fill);
            } else {
                let fname = photo
                    .path
                    .file_name()
                    .map(|n| n.to_string_lossy().into_owned())
                    .unwrap_or_else(|| format!("Photo {}", i + 1));
                preview_box = preview_box.center().padding(10.0).child(
                    text(fname)
                        .font(k.ty.small)
                        .color(theme.subtle_text)
                        .wrap(),
                );
            }

            let top_controls = row()
                .w(164.0)
                .px(8.0)
                .pt(8.0)
                .mt(-164.0)
                .justify_between()
                .items_center()
                .child(if count > 1 {
                    row()
                        .gap(4.0)
                        .child(
                            row()
                                .key(format!("create-left-{i}"))
                                .role("button")
                                .label("Move photo left")
                                .size(24.0, 24.0)
                                .radius(12.0)
                                .center()
                                .cursor(if i > 0 { Cursor::Pointer } else { Cursor::Default })
                                .fill(theme.overlay_bg)
                                .opacity(if i > 0 { 1.0 } else { 0.4 })
                                .child(icon(&ICON_CHEVRON_LEFT, 13.0).color(Color::WHITE))
                                .on_press(move |s: &mut AppState| s.move_create_photo(i, -1)),
                        )
                        .child(
                            row()
                                .key(format!("create-right-{i}"))
                                .role("button")
                                .label("Move photo right")
                                .size(24.0, 24.0)
                                .radius(12.0)
                                .center()
                                .cursor(if i + 1 < count {
                                    Cursor::Pointer
                                } else {
                                    Cursor::Default
                                })
                                .fill(theme.overlay_bg)
                                .opacity(if i + 1 < count { 1.0 } else { 0.4 })
                                .child(icon(&ICON_CHEVRON_RIGHT, 13.0).color(Color::WHITE))
                                .on_press(move |s: &mut AppState| s.move_create_photo(i, 1)),
                        )
                } else {
                    el().h(24.0)
                })
                .child(
                    row()
                        .key(format!("create-remove-{i}"))
                        .role("button")
                        .label("Remove photo")
                        .size(24.0, 24.0)
                        .radius(12.0)
                        .center()
                        .cursor(Cursor::Pointer)
                        .fill(theme.overlay_bg)
                        .child(icon(&ICON_X, 13.0).color(Color::WHITE))
                        .on_press(move |s: &mut AppState| s.remove_create_photo(i)),
                );

            strip = strip.child(
                col()
                    .key(format!("create-thumb-{i}"))
                    .size(164.0, 164.0)
                    .child(preview_box)
                    .child(top_controls),
            );
        }
        photo_section = photo_section.child(strip);
    }

    if count < MAX_POST_IMAGES {
        let drop_zone = col()
            .key("create-drop-zone")
            .role("button")
            .label("Add photos")
            .w_full()
            .h(148.0)
            .gap(8.0)
            .center()
            .radius(12.0)
            .cursor(Cursor::Pointer)
            .fill(if s.create_drop_hover {
                theme.accent_soft
            } else {
                theme.card_bg
            })
            .border(
                if s.create_drop_hover { 2.0 } else { 1.0 },
                if s.create_drop_hover {
                    theme.accent
                } else {
                    theme.card_border
                },
            )
            .border_dash(6.0, 4.0)
            .child(icon(&ICON_IMAGE_PLUS, 26.0).color(theme.accent))
            .child(
                text(if s.create_drop_hover {
                    "Drop photos to add"
                } else {
                    "Drop photos here or click to choose"
                })
                .font(k.ty.ui_medium)
                .color(c.text_base),
            )
            .child(
                text("Up to 10 photos (JPEG, PNG, WebP, GIF, or HEIC)")
                    .font(k.ty.small)
                    .color(theme.subtle_text),
            )
            .on_drop_hover(|s: &mut AppState, over, _| s.create_drop_hover = over)
            .on_drop_files(|s: &mut AppState, files, _| {
                s.create_drop_hover = false;
                s.add_create_photos(files.to_vec());
            })
            .on_press(|_: &mut AppState, tx: &mut Tx| {
                let options = FileDialogOptions {
                    title: "Choose photos".into(),
                    ..Default::default()
                };
                tx.open_files(options, |s: &mut AppState, result, _| match result {
                    Ok(Some(files)) => s.add_create_photos(files),
                    Ok(None) => {}
                    Err(e) => s.create_error = Some(format!("Could not open file picker: {e}")),
                });
            });
        photo_section = photo_section.child(drop_zone);
    }

    if let Some(err) = &s.create_error {
        photo_section = photo_section.child(
            text(err.clone())
                .key("create-error")
                .font(k.ty.small_medium)
                .color(c.danger.fg)
                .wrap(),
        );
    }

    let caption_field = Field::new()
        .label("Caption")
        .control(
            TextArea::new(&s.create_caption)
                .label("Caption")
                .placeholder("Write a caption…")
                .width(None)
                .rows(4)
                .return_inserts_newline(true)
                .on_edit(|s: &mut AppState| &mut s.create_caption)
                .build(k)
                .key("create-caption"),
        )
        .build(k);

    let location_field = Field::new()
        .label("Location")
        .control(
            TextInput::new(&s.create_location)
                .label("Location")
                .placeholder("Add a place (optional)")
                .width(None)
                .on_edit(|s: &mut AppState| &mut s.create_location)
                .on_submit(|s: &mut AppState, _| s.submit_create_post())
                .build(k)
                .key("create-location"),
        )
        .build(k);

    let share_btn = Button::new(if s.create_uploading {
        "Uploading photos…"
    } else {
        "Share"
    })
    .skin(theme.primary_skin())
    .control_size(ControlSize::Large)
    .disabled(s.create_uploading || s.create_photos.is_empty())
    .on_press(|s: &mut AppState| s.submit_create_post())
    .build(k)
    .key("create-submit")
    .w_full();

    col()
        .key("create-page")
        .w_full()
        .padding(24.0)
        .gap(20.0)
        .radius(14.0)
        .fill(theme.card_bg)
        .border(1.0, theme.card_border)
        .child(photo_section)
        .child(caption_field)
        .child(location_field)
        .child(share_btn)
}
