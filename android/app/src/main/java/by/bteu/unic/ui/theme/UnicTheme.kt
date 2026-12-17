package by.bteu.unic.ui.theme

import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.FastOutSlowInEasing
import androidx.compose.animation.core.tween
import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Typography
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.*
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.ColorFilter
import androidx.compose.ui.graphics.ColorMatrix
import androidx.compose.ui.graphics.lerp
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.sp
import by.bteu.unic.model.AppearanceMode
import by.bteu.unic.model.CustomThemeColors
import by.bteu.unic.model.ThemePaletteId
import kotlin.math.PI
import kotlin.math.cos
import kotlin.math.pow
import kotlin.math.roundToInt
import kotlin.math.sin

@Immutable
data class UnicColors(
    val isLight: Boolean,
    val bg: Color,
    val surface: Color,
    val surfaceGlass: Color,
    val surfaceFrosted: Color,
    val surfaceThin: Color,
    val surfaceSoft: Color,
    val surfaceStrong: Color,
    val glassClearTop: Color,
    val glassClearMid: Color,
    val glassClearBottom: Color,
    val glassClearBorder: Color,
    val glassFrostedTop: Color,
    val glassFrostedMid: Color,
    val glassFrostedBottom: Color,
    val glassFrostedBorder: Color,
    val glassThinBg: Color,
    val glassThinBorder: Color,
    val glassDockTop: Color,
    val glassDockMid: Color,
    val glassDockBottom: Color,
    val glassDockBorder: Color,
    val specularTop: Color,
    val specularLine: Color,
    val border: Color,
    val borderStrong: Color,
    val text: Color,
    val muted: Color,
    val dim: Color,
    val accent: Color,
    val accentStrong: Color,
    val accentSoft: Color,
    val accentBorder: Color,
    val deep: Color,
    val gold: Color,
    val goldSoft: Color,
    val goldBorder: Color,
    val teal: Color,
    val tealSoft: Color,
    val live: Color,
    val liveSoft: Color,
    val liveBorder: Color,
    val exam: Color,
    val examSoft: Color,
    val hueDegrees: Float,
    val hueSat: Float,
)

private data class PalettePreset(
    val bg: Color,
    val surface: Color,
    val accent: Color,
    val accentStrong: Color,
    val text: Color,
    val muted: Color,
    val gold: Color,
    val info: Color,
)

private val PRESETS_DARK = mapOf(
    ThemePaletteId.BTEU to PalettePreset(Color(0xFF060B17), Color(0xFF111B2E), Color(0xFF3D7EE6), Color(0xFF8BB9FF), Color(0xFFF1F5FF), Color(0xFF9DB4DC), Color(0xFFF2C24F), Color(0xFF57D6BD)),
    ThemePaletteId.TEAL2026 to PalettePreset(Color(0xFF04151A), Color(0xFF0B252D), Color(0xFF13848C), Color(0xFF4ED6D1), Color(0xFFEAF9FA), Color(0xFF8EC0C5), Color(0xFFECC46C), Color(0xFF5CE0B8)),
    ThemePaletteId.EMERALD to PalettePreset(Color(0xFF061611), Color(0xFF0E281F), Color(0xFF188862), Color(0xFF64DBB0), Color(0xFFEAF8F2), Color(0xFF95BFB0), Color(0xFFE8C477), Color(0xFF5AD4A4)),
    ThemePaletteId.VIOLET to PalettePreset(Color(0xFF0E0B1C), Color(0xFF1E1836), Color(0xFF7B61D9), Color(0xFFB8A6FF), Color(0xFFF3EFFF), Color(0xFFAEA2D4), Color(0xFFE9C27C), Color(0xFF70CDB9)),
    ThemePaletteId.ROSE to PalettePreset(Color(0xFF180B13), Color(0xFF2B1623), Color(0xFFBE5C86), Color(0xFFF2A4C2), Color(0xFFFFF0F6), Color(0xFFC9A1B3), Color(0xFFE9C17B), Color(0xFF6EC9B8)),
    ThemePaletteId.AMBER to PalettePreset(Color(0xFF161007), Color(0xFF291E12), Color(0xFFBF7A22), Color(0xFFF2BD64), Color(0xFFFFF6E8), Color(0xFFC6B194), Color(0xFFF2BD64), Color(0xFF6BC9B1)),
)

private val PRESETS_LIGHT = mapOf(
    ThemePaletteId.BTEU to PalettePreset(Color(0xFFEEF3FB), Color(0xFFFFFFFF), Color(0xFF2962C9), Color(0xFF1E4EC2), Color(0xFF12203A), Color(0xFF4D6185), Color(0xFFB57F1F), Color(0xFF128571)),
    ThemePaletteId.TEAL2026 to PalettePreset(Color(0xFFEAF6F7), Color(0xFFFFFFFF), Color(0xFF0B6E75), Color(0xFF10848C), Color(0xFF0B292E), Color(0xFF446D73), Color(0xFFAE7D1E), Color(0xFF11876E)),
    ThemePaletteId.EMERALD to PalettePreset(Color(0xFFEEF8F3), Color(0xFFFFFFFF), Color(0xFF127351), Color(0xFF0E5E42), Color(0xFF123023), Color(0xFF496E5E), Color(0xFFAD8433), Color(0xFF158662)),
    ThemePaletteId.VIOLET to PalettePreset(Color(0xFFF3F0FA), Color(0xFFFFFFFF), Color(0xFF684CC4), Color(0xFF563CB0), Color(0xFF251C42), Color(0xFF635688), Color(0xFFAB8136), Color(0xFF1E8873)),
    ThemePaletteId.ROSE to PalettePreset(Color(0xFFFCF1F5), Color(0xFFFFFFFF), Color(0xFFA94872), Color(0xFF91385F), Color(0xFF381E2B), Color(0xFF7A5968), Color(0xFFAE7F36), Color(0xFF1C8674)),
    ThemePaletteId.AMBER to PalettePreset(Color(0xFFFBF5EB), Color(0xFFFFFFFF), Color(0xFF9C6218), Color(0xFF83500F), Color(0xFF362512), Color(0xFF786349), Color(0xFFA66D20), Color(0xFF1F876F)),
)

fun parseHexColor(hex: String, fallback: Color): Color = runCatching {
    val clean = hex.trim().removePrefix("#")
    val value = when (clean.length) {
        3 -> buildString { clean.forEach { append(it); append(it) } }.toLong(16) or 0xFF000000L
        6 -> clean.toLong(16) or 0xFF000000L
        8 -> clean.toLong(16)
        else -> return fallback
    }
    Color(value.toInt())
}.getOrDefault(fallback)

fun isValidHexColor(hex: String): Boolean {
    val clean = hex.trim().removePrefix("#")
    return clean.length in setOf(3, 6) && clean.all { it in '0'..'9' || it in 'a'..'f' || it in 'A'..'F' }
}

fun colorToHex(color: Color): String {
    val r = (color.red * 255f).roundToInt().coerceIn(0, 255)
    val g = (color.green * 255f).roundToInt().coerceIn(0, 255)
    val b = (color.blue * 255f).roundToInt().coerceIn(0, 255)
    return "#%02X%02X%02X".format(r, g, b)
}

fun hueFilterFor(degrees: Float, saturation: Float = 1f): ColorFilter? {
    if (degrees == 0f && saturation == 1f) return null
    val angle = degrees * (PI / 180.0)
    val cosA = cos(angle).toFloat()
    val sinA = sin(angle).toFloat()
    val lumR = 0.213f
    val lumG = 0.715f
    val lumB = 0.072f

    val hueMat = ColorMatrix(
        floatArrayOf(
            lumR + cosA * (1 - lumR) + sinA * (-lumR), lumG + cosA * (-lumG) + sinA * (-lumG), lumB + cosA * (-lumB) + sinA * (1 - lumB), 0f, 0f,
            lumR + cosA * (-lumR) + sinA * 0.143f, lumG + cosA * (1 - lumG) + sinA * 0.140f, lumB + cosA * (-lumB) + sinA * (-0.283f), 0f, 0f,
            lumR + cosA * (-lumR) + sinA * (-(1 - lumR)), lumG + cosA * (-lumG) + sinA * lumG, lumB + cosA * (1 - lumB) + sinA * lumB, 0f, 0f,
            0f, 0f, 0f, 1f, 0f,
        )
    )
    if (saturation != 1f) {
        val satMat = ColorMatrix().apply { setToSaturation(saturation) }
        hueMat.timesAssign(satMat)
    }
    return ColorFilter.colorMatrix(hueMat)
}

val LocalUnicColors = compositionLocalOf {
    buildUnicColors(isLight = false, palette = ThemePaletteId.BTEU, custom = CustomThemeColors())
}

fun buildUnicColors(
    isLight: Boolean,
    palette: ThemePaletteId,
    custom: CustomThemeColors,
): UnicColors {
    val preset = if (palette == ThemePaletteId.CUSTOM) {
        val bg = parseHexColor(custom.background, Color(0xFF080E1B))
        val surface = parseHexColor(custom.surface, Color(0xFF121E32))
        val accent = parseHexColor(custom.accent, Color(0xFF5D8DFF))
        val text = parseHexColor(custom.text, Color(0xFFF1F5FF))
        val muted = parseHexColor(custom.muted, Color(0xFF9EABC4))
        PalettePreset(
            bg = bg,
            surface = surface,
            accent = accent,
            accentStrong = lerp(accent, if (isLight) Color.Black else Color.White, if (isLight) 0.14f else 0.25f),
            text = text,
            muted = muted,
            gold = Color(0xFFD9B36B),
            info = lerp(accent, Color(0xFF36B995), 0.58f),
        )
    } else {
        val map = if (isLight) PRESETS_LIGHT else PRESETS_DARK
        map[palette] ?: map.getValue(ThemePaletteId.BTEU)
    }

    val deep = lerp(preset.accent, if (isLight) Color(0xFF061520) else preset.bg, if (isLight) 0.28f else 0.54f)
    val dim = lerp(preset.muted, preset.bg, if (isLight) 0.18f else 0.22f)
    val live = if (isLight) Color(0xFF108556) else Color(0xFF39D995)
    val exam = if (isLight) Color(0xFFC74757) else Color(0xFFFF8B98)
    val borderBase = if (isLight) deep else Color(0xFFD9E5FF)

    val (hueDeg, hueSat) = when (palette) {
        ThemePaletteId.BTEU, ThemePaletteId.CUSTOM -> 0f to 1f
        ThemePaletteId.TEAL2026 -> -42f to 1.12f
        ThemePaletteId.EMERALD -> -72f to 1.06f
        ThemePaletteId.VIOLET -> 42f to 1.08f
        ThemePaletteId.ROSE -> 102f to 0.95f
        ThemePaletteId.AMBER -> 165f to 1.05f
    }

    // Mini App cosmic-v21.css Spatial Glass materials parity (Clear / Frosted / Thin / Dock)
    val glassClearTop = if (isLight) Color.White.copy(alpha = 0.86f) else preset.text.copy(alpha = 0.11f)
    val glassClearMid = if (isLight) preset.accent.copy(alpha = 0.10f) else preset.accentStrong.copy(alpha = 0.055f)
    val glassClearBottom = if (isLight) Color.White.copy(alpha = 0.66f) else preset.surface.copy(alpha = 0.30f)
    val glassClearBorder = if (isLight) Color.White.copy(alpha = 0.92f) else preset.text.copy(alpha = 0.23f)

    val glassFrostedTop = if (isLight) Color.White.copy(alpha = 0.88f) else preset.accentStrong.copy(alpha = 0.10f)
    val glassFrostedMid = if (isLight) Color.White.copy(alpha = 0.72f) else preset.surface.copy(alpha = 0.54f)
    val glassFrostedBottom = if (isLight) preset.bg.copy(alpha = 0.80f) else preset.bg.copy(alpha = 0.68f)
    val glassFrostedBorder = if (isLight) deep.copy(alpha = 0.12f) else preset.accentStrong.copy(alpha = 0.19f)

    val glassThinBg = if (isLight) Color.White.copy(alpha = 0.74f) else preset.surface.copy(alpha = 0.38f)
    val glassThinBorder = if (isLight) deep.copy(alpha = 0.13f) else preset.accentStrong.copy(alpha = 0.18f)

    val glassDockTop = if (isLight) Color.White.copy(alpha = 0.90f) else preset.accentStrong.copy(alpha = 0.15f)
    val glassDockMid = if (isLight) Color.White.copy(alpha = 0.80f) else preset.surface.copy(alpha = 0.64f)
    val glassDockBottom = if (isLight) preset.bg.copy(alpha = 0.86f) else preset.bg.copy(alpha = 0.76f)
    val glassDockBorder = if (isLight) deep.copy(alpha = 0.14f) else preset.accentStrong.copy(alpha = 0.24f)

    return UnicColors(
        isLight = isLight,
        bg = preset.bg,
        surface = preset.surface,
        surfaceGlass = if (isLight) Color.White.copy(alpha = 0.76f) else preset.surface.copy(alpha = 0.42f),
        surfaceFrosted = if (isLight) Color.White.copy(alpha = 0.84f) else preset.surface.copy(alpha = 0.58f),
        surfaceThin = glassThinBg,
        surfaceSoft = if (isLight) preset.bg.copy(alpha = 0.66f) else lerp(preset.surface, preset.bg, 0.32f).copy(alpha = 0.56f),
        surfaceStrong = lerp(preset.surface, preset.text, if (isLight) 0.04f else 0.09f),
        glassClearTop = glassClearTop,
        glassClearMid = glassClearMid,
        glassClearBottom = glassClearBottom,
        glassClearBorder = glassClearBorder,
        glassFrostedTop = glassFrostedTop,
        glassFrostedMid = glassFrostedMid,
        glassFrostedBottom = glassFrostedBottom,
        glassFrostedBorder = glassFrostedBorder,
        glassThinBg = glassThinBg,
        glassThinBorder = glassThinBorder,
        glassDockTop = glassDockTop,
        glassDockMid = glassDockMid,
        glassDockBottom = glassDockBottom,
        glassDockBorder = glassDockBorder,
        specularTop = Color.White.copy(alpha = if (isLight) 0.88f else 0.22f),
        specularLine = if (isLight) Color.White.copy(alpha = 0.72f) else preset.text.copy(alpha = 0.13f),
        border = borderBase.copy(alpha = if (isLight) 0.11f else 0.12f),
        borderStrong = borderBase.copy(alpha = if (isLight) 0.20f else 0.21f),
        text = preset.text,
        muted = preset.muted,
        dim = dim,
        accent = preset.accent,
        accentStrong = preset.accentStrong,
        accentSoft = preset.accent.copy(alpha = if (isLight) 0.13f else 0.18f),
        accentBorder = preset.accentStrong.copy(alpha = if (isLight) 0.36f else 0.42f),
        deep = deep,
        gold = preset.gold,
        goldSoft = preset.gold.copy(alpha = if (isLight) 0.14f else 0.15f),
        goldBorder = preset.gold.copy(alpha = if (isLight) 0.34f else 0.36f),
        teal = preset.info,
        tealSoft = preset.info.copy(alpha = if (isLight) 0.14f else 0.15f),
        live = live,
        liveSoft = live.copy(alpha = 0.14f),
        liveBorder = live.copy(alpha = if (isLight) 0.32f else 0.36f),
        exam = exam,
        examSoft = exam.copy(alpha = 0.14f),
        hueDegrees = hueDeg,
        hueSat = hueSat,
    )
}

private fun lerpUnicColors(a: UnicColors, b: UnicColors, fraction: Float): UnicColors {
    if (fraction >= 0.999f) return b
    if (fraction <= 0.001f) return a
    return UnicColors(
        isLight = b.isLight,
        bg = lerp(a.bg, b.bg, fraction),
        surface = lerp(a.surface, b.surface, fraction),
        surfaceGlass = lerp(a.surfaceGlass, b.surfaceGlass, fraction),
        surfaceFrosted = lerp(a.surfaceFrosted, b.surfaceFrosted, fraction),
        surfaceThin = lerp(a.surfaceThin, b.surfaceThin, fraction),
        surfaceSoft = lerp(a.surfaceSoft, b.surfaceSoft, fraction),
        surfaceStrong = lerp(a.surfaceStrong, b.surfaceStrong, fraction),
        glassClearTop = lerp(a.glassClearTop, b.glassClearTop, fraction),
        glassClearMid = lerp(a.glassClearMid, b.glassClearMid, fraction),
        glassClearBottom = lerp(a.glassClearBottom, b.glassClearBottom, fraction),
        glassClearBorder = lerp(a.glassClearBorder, b.glassClearBorder, fraction),
        glassFrostedTop = lerp(a.glassFrostedTop, b.glassFrostedTop, fraction),
        glassFrostedMid = lerp(a.glassFrostedMid, b.glassFrostedMid, fraction),
        glassFrostedBottom = lerp(a.glassFrostedBottom, b.glassFrostedBottom, fraction),
        glassFrostedBorder = lerp(a.glassFrostedBorder, b.glassFrostedBorder, fraction),
        glassThinBg = lerp(a.glassThinBg, b.glassThinBg, fraction),
        glassThinBorder = lerp(a.glassThinBorder, b.glassThinBorder, fraction),
        glassDockTop = lerp(a.glassDockTop, b.glassDockTop, fraction),
        glassDockMid = lerp(a.glassDockMid, b.glassDockMid, fraction),
        glassDockBottom = lerp(a.glassDockBottom, b.glassDockBottom, fraction),
        glassDockBorder = lerp(a.glassDockBorder, b.glassDockBorder, fraction),
        specularTop = lerp(a.specularTop, b.specularTop, fraction),
        specularLine = lerp(a.specularLine, b.specularLine, fraction),
        border = lerp(a.border, b.border, fraction),
        borderStrong = lerp(a.borderStrong, b.borderStrong, fraction),
        text = lerp(a.text, b.text, fraction),
        muted = lerp(a.muted, b.muted, fraction),
        dim = lerp(a.dim, b.dim, fraction),
        accent = lerp(a.accent, b.accent, fraction),
        accentStrong = lerp(a.accentStrong, b.accentStrong, fraction),
        accentSoft = lerp(a.accentSoft, b.accentSoft, fraction),
        accentBorder = lerp(a.accentBorder, b.accentBorder, fraction),
        deep = lerp(a.deep, b.deep, fraction),
        gold = lerp(a.gold, b.gold, fraction),
        goldSoft = lerp(a.goldSoft, b.goldSoft, fraction),
        goldBorder = lerp(a.goldBorder, b.goldBorder, fraction),
        teal = lerp(a.teal, b.teal, fraction),
        tealSoft = lerp(a.tealSoft, b.tealSoft, fraction),
        live = lerp(a.live, b.live, fraction),
        liveSoft = lerp(a.liveSoft, b.liveSoft, fraction),
        liveBorder = lerp(a.liveBorder, b.liveBorder, fraction),
        exam = lerp(a.exam, b.exam, fraction),
        examSoft = lerp(a.examSoft, b.examSoft, fraction),
        hueDegrees = b.hueDegrees,
        hueSat = b.hueSat,
    )
}

@Composable
fun paletteSwatchColors(palette: ThemePaletteId, isLight: Boolean): Triple<Color, Color, Color> {
    val map = if (isLight) PRESETS_LIGHT else PRESETS_DARK
    val p = map[palette] ?: map.getValue(ThemePaletteId.BTEU)
    return Triple(p.accentStrong, p.accent, p.gold)
}

@Composable
fun UnicTheme(
    appearanceMode: AppearanceMode,
    paletteId: ThemePaletteId,
    customColors: CustomThemeColors,
    content: @Composable () -> Unit,
) {
    val systemDark = isSystemInDarkTheme()
    val isLight = when (appearanceMode) {
        AppearanceMode.LIGHT -> true
        AppearanceMode.DARK -> false
        AppearanceMode.SYSTEM -> !systemDark
    }

    val target = remember(isLight, paletteId, customColors) {
        buildUnicColors(isLight = isLight, palette = paletteId, custom = customColors)
    }

    // Single fraction animatable replaces 25 parallel color observers -> zero recomposition cost during normal scrolling
    var fromColors by remember { mutableStateOf(target) }
    var currentTarget by remember { mutableStateOf(target) }
    val blend = remember { Animatable(1f) }

    LaunchedEffect(target) {
        if (target != currentTarget) {
            fromColors = lerpUnicColors(fromColors, currentTarget, blend.value)
            currentTarget = target
            blend.snapTo(0f)
            blend.animateTo(1f, tween(durationMillis = 280, easing = FastOutSlowInEasing))
        }
    }

    val resolved = remember(fromColors, currentTarget, blend.value) {
        lerpUnicColors(fromColors, currentTarget, blend.value)
    }

    val m3Scheme = remember(resolved.isLight, resolved.accent, resolved.bg, resolved.surface, resolved.text) {
        if (resolved.isLight) {
            lightColorScheme(
                primary = resolved.accent,
                onPrimary = Color.White,
                background = resolved.bg,
                onBackground = resolved.text,
                surface = resolved.surface,
                onSurface = resolved.text,
                surfaceVariant = resolved.surfaceSoft,
                onSurfaceVariant = resolved.muted,
                outline = resolved.borderStrong,
            )
        } else {
            darkColorScheme(
                primary = resolved.accent,
                onPrimary = Color.White,
                background = resolved.bg,
                onBackground = resolved.text,
                surface = resolved.surface,
                onSurface = resolved.text,
                surfaceVariant = resolved.surfaceSoft,
                onSurfaceVariant = resolved.muted,
                outline = resolved.borderStrong,
            )
        }
    }

    val typography = remember {
        Typography(
            headlineLarge = TextStyle(fontSize = 30.sp, fontWeight = FontWeight.ExtraBold, letterSpacing = (-0.6).sp),
            headlineMedium = TextStyle(fontSize = 24.sp, fontWeight = FontWeight.Bold, letterSpacing = (-0.4).sp),
            titleLarge = TextStyle(fontSize = 19.sp, fontWeight = FontWeight.Bold, letterSpacing = (-0.3).sp),
            titleMedium = TextStyle(fontSize = 16.sp, fontWeight = FontWeight.SemiBold, letterSpacing = (-0.2).sp),
            bodyLarge = TextStyle(fontSize = 15.sp, fontWeight = FontWeight.Normal, lineHeight = 21.sp),
            bodyMedium = TextStyle(fontSize = 13.sp, fontWeight = FontWeight.Normal, lineHeight = 18.sp),
            labelLarge = TextStyle(fontSize = 13.sp, fontWeight = FontWeight.SemiBold),
            labelSmall = TextStyle(fontSize = 11.sp, fontWeight = FontWeight.SemiBold, letterSpacing = 0.6.sp),
        )
    }

    CompositionLocalProvider(LocalUnicColors provides resolved) {
        MaterialTheme(
            colorScheme = m3Scheme,
            typography = typography,
            content = content,
        )
    }
}

fun relativeLuminance(color: Color): Double {
    fun linearize(channel: Float): Double {
        val c = channel.toDouble()
        return if (c <= 0.03928) c / 12.92 else ((c + 0.055) / 1.055).pow(2.4)
    }
    return 0.2126 * linearize(color.red) +
        0.7152 * linearize(color.green) +
        0.0722 * linearize(color.blue)
}

fun contrastRatio(fg: Color, bg: Color): Double {
    val l1 = relativeLuminance(fg)
    val l2 = relativeLuminance(bg)
    val lighter = maxOf(l1, l2)
    val darker = minOf(l1, l2)
    return (lighter + 0.05) / (darker + 0.05)
}

fun suggestContrastTextColor(bg: Color): Color {
    val darkText = Color(0xFF0B1520)
    val lightText = Color(0xFFF3F6FF)
    return if (contrastRatio(darkText, bg) >= contrastRatio(lightText, bg)) darkText else lightText
}
