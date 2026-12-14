package by.bteu.unic.ui.theme

import androidx.compose.animation.animateColorAsState
import androidx.compose.animation.core.Spring
import androidx.compose.animation.core.spring
import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Typography
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.Immutable
import androidx.compose.runtime.compositionLocalOf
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
import kotlin.math.sin

@Immutable
data class UnicColors(
    val isLight: Boolean,
    val bg: Color,
    val surface: Color,
    val surfaceGlass: Color,
    val surfaceSoft: Color,
    val surfaceStrong: Color,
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

fun colorToHex(color: Color): String {
    val r = (color.red * 255).toInt().coerceIn(0, 255)
    val g = (color.green * 255).toInt().coerceIn(0, 255)
    val b = (color.blue * 255).toInt().coerceIn(0, 255)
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

private fun buildUnicColors(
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

    return UnicColors(
        isLight = isLight,
        bg = preset.bg,
        surface = preset.surface,
        surfaceGlass = preset.surface.copy(alpha = if (isLight) 0.84f else 0.72f),
        surfaceSoft = lerp(preset.surface, preset.bg, if (isLight) 0.32f else 0.38f),
        surfaceStrong = lerp(preset.surface, preset.text, if (isLight) 0.04f else 0.08f),
        border = borderBase.copy(alpha = if (isLight) 0.13f else 0.12f),
        borderStrong = borderBase.copy(alpha = if (isLight) 0.22f else 0.21f),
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

    val target = buildUnicColors(isLight = isLight, palette = paletteId, custom = customColors)
    val animSpec = spring<Color>(stiffness = Spring.StiffnessLow)

    val animated = UnicColors(
        isLight = target.isLight,
        bg = animateColorAsState(target.bg, animSpec, label = "bg").value,
        surface = animateColorAsState(target.surface, animSpec, label = "surface").value,
        surfaceGlass = animateColorAsState(target.surfaceGlass, animSpec, label = "glass").value,
        surfaceSoft = animateColorAsState(target.surfaceSoft, animSpec, label = "soft").value,
        surfaceStrong = animateColorAsState(target.surfaceStrong, animSpec, label = "strong").value,
        border = animateColorAsState(target.border, animSpec, label = "border").value,
        borderStrong = animateColorAsState(target.borderStrong, animSpec, label = "borderStrong").value,
        text = animateColorAsState(target.text, animSpec, label = "text").value,
        muted = animateColorAsState(target.muted, animSpec, label = "muted").value,
        dim = animateColorAsState(target.dim, animSpec, label = "dim").value,
        accent = animateColorAsState(target.accent, animSpec, label = "accent").value,
        accentStrong = animateColorAsState(target.accentStrong, animSpec, label = "accentStrong").value,
        accentSoft = animateColorAsState(target.accentSoft, animSpec, label = "accentSoft").value,
        accentBorder = animateColorAsState(target.accentBorder, animSpec, label = "accentBorder").value,
        deep = animateColorAsState(target.deep, animSpec, label = "deep").value,
        gold = animateColorAsState(target.gold, animSpec, label = "gold").value,
        goldSoft = animateColorAsState(target.goldSoft, animSpec, label = "goldSoft").value,
        goldBorder = animateColorAsState(target.goldBorder, animSpec, label = "goldBorder").value,
        teal = animateColorAsState(target.teal, animSpec, label = "teal").value,
        tealSoft = animateColorAsState(target.tealSoft, animSpec, label = "tealSoft").value,
        live = animateColorAsState(target.live, animSpec, label = "live").value,
        liveSoft = animateColorAsState(target.liveSoft, animSpec, label = "liveSoft").value,
        liveBorder = animateColorAsState(target.liveBorder, animSpec, label = "liveBorder").value,
        exam = animateColorAsState(target.exam, animSpec, label = "exam").value,
        examSoft = animateColorAsState(target.examSoft, animSpec, label = "examSoft").value,
        hueDegrees = target.hueDegrees,
        hueSat = target.hueSat,
    )

    val m3Scheme = if (isLight) {
        lightColorScheme(
            primary = animated.accent,
            onPrimary = Color.White,
            background = animated.bg,
            onBackground = animated.text,
            surface = animated.surface,
            onSurface = animated.text,
            surfaceVariant = animated.surfaceSoft,
            onSurfaceVariant = animated.muted,
            outline = animated.borderStrong,
        )
    } else {
        darkColorScheme(
            primary = animated.accent,
            onPrimary = Color.White,
            background = animated.bg,
            onBackground = animated.text,
            surface = animated.surface,
            onSurface = animated.text,
            surfaceVariant = animated.surfaceSoft,
            onSurfaceVariant = animated.muted,
            outline = animated.borderStrong,
        )
    }

    val typography = Typography(
        headlineLarge = TextStyle(fontSize = 30.sp, fontWeight = FontWeight.ExtraBold, letterSpacing = (-0.6).sp),
        headlineMedium = TextStyle(fontSize = 24.sp, fontWeight = FontWeight.Bold, letterSpacing = (-0.4).sp),
        titleLarge = TextStyle(fontSize = 19.sp, fontWeight = FontWeight.Bold, letterSpacing = (-0.3).sp),
        titleMedium = TextStyle(fontSize = 16.sp, fontWeight = FontWeight.SemiBold, letterSpacing = (-0.2).sp),
        bodyLarge = TextStyle(fontSize = 15.sp, fontWeight = FontWeight.Normal, lineHeight = 21.sp),
        bodyMedium = TextStyle(fontSize = 13.sp, fontWeight = FontWeight.Normal, lineHeight = 18.sp),
        labelLarge = TextStyle(fontSize = 13.sp, fontWeight = FontWeight.SemiBold),
        labelSmall = TextStyle(fontSize = 11.sp, fontWeight = FontWeight.SemiBold, letterSpacing = 0.6.sp),
    )

    CompositionLocalProvider(LocalUnicColors provides animated) {
        MaterialTheme(
            colorScheme = m3Scheme,
            typography = typography,
            content = content,
        )
    }
}
