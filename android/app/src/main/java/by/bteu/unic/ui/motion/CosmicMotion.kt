package by.bteu.unic.ui.motion

import androidx.annotation.DrawableRes
import androidx.compose.animation.core.*
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.gestures.detectDragGestures
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.interaction.collectIsPressedAsState
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.CalendarMonth
import androidx.compose.material.icons.rounded.FactCheck
import androidx.compose.material.icons.rounded.Person
import androidx.compose.material3.Icon
import androidx.compose.material3.Text
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.composed
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.drawWithCache
import androidx.compose.ui.draw.shadow
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Shape
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.hapticfeedback.HapticFeedbackType
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.platform.LocalHapticFeedback
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import by.bteu.unic.model.MainTab
import by.bteu.unic.ui.theme.LocalUnicColors
import by.bteu.unic.ui.theme.hueFilterFor
import kotlinx.coroutines.launch
import kotlin.math.PI
import kotlin.math.cos
import kotlin.math.sin

enum class GlassTier { CLEAR, FROSTED, THIN }

/**
 * Тактильное пружинное нажатие (60/120fps GPU scale без перекомпоновки содержимого).
 */
fun Modifier.bounceClick(
    pressedScale: Float = 0.965f,
    enabled: Boolean = true,
    onClick: () -> Unit,
): Modifier = composed {
    val source = remember { MutableInteractionSource() }
    val pressed by source.collectIsPressedAsState()
    val scale by animateFloatAsState(
        targetValue = if (pressed && enabled) pressedScale else 1f,
        animationSpec = spring(dampingRatio = 0.58f, stiffness = 520f),
        label = "bounceScale",
    )
    this
        .graphicsLayer {
            scaleX = scale
            scaleY = scale
        }
        .clickable(
            interactionSource = source,
            indication = null,
            enabled = enabled,
            onClick = onClick,
        )
}

/**
 * Полноэкранный GPU-кешированный космический фон:
 * Градиенты создаются ОДИН раз внутри drawWithCache, а движение выполняется исключительно
 * через hardware-accelerated graphicsLayer (zero allocations per frame).
 */
@Composable
fun CosmicAmbientBackground(
    modifier: Modifier = Modifier,
) {
    val c = LocalUnicColors.current
    val inf = rememberInfiniteTransition(label = "cosmicBg")
    val drift by inf.animateFloat(
        initialValue = 0f,
        targetValue = (2 * PI).toFloat(),
        animationSpec = infiniteRepeatable(
            animation = tween(durationMillis = 18000, easing = LinearEasing),
            repeatMode = RepeatMode.Restart,
        ),
        label = "drift",
    )
    val pulse by inf.animateFloat(
        initialValue = 0.94f,
        targetValue = 1.07f,
        animationSpec = infiniteRepeatable(
            animation = tween(durationMillis = 7500, easing = FastOutSlowInEasing),
            repeatMode = RepeatMode.Reverse,
        ),
        label = "pulse",
    )

    val orbAlpha = if (c.isLight) 0.22f else 0.34f
    val topDomeAlpha = if (c.isLight) 0.17f else 0.29f
    val planeBrush = remember(c.isLight, c.accent, c.accentStrong, c.surface) {
        Brush.linearGradient(
            colors = if (c.isLight) {
                listOf(Color.White.copy(alpha = 0.62f), c.accent.copy(alpha = 0.05f))
            } else {
                listOf(c.accentStrong.copy(alpha = 0.08f), c.surface.copy(alpha = 0.02f))
            },
        )
    }
    val planeStroke = if (c.isLight) Color.White.copy(alpha = 0.72f) else c.accentStrong.copy(alpha = 0.14f)

    Box(
        modifier = modifier
            .fillMaxSize()
            .background(c.bg)
            .drawWithCache {
                val center = Offset(size.width * 0.50f, -size.height * 0.06f)
                val radius = size.width * 0.96f
                val domeBrush = Brush.radialGradient(
                    colors = listOf(
                        c.accent.copy(alpha = topDomeAlpha),
                        c.deep.copy(alpha = topDomeAlpha * 0.55f),
                        Color.Transparent,
                    ),
                    center = center,
                    radius = radius,
                )
                onDrawBehind {
                    drawCircle(brush = domeBrush, radius = radius, center = center)
                }
            },
    ) {
        // Cached Orb 1 — top-right accent glow
        Spacer(
            modifier = Modifier
                .fillMaxSize()
                .graphicsLayer {
                    val w = size.width
                    val h = size.height
                    translationX = cos(drift) * w * 0.045f
                    translationY = sin(drift) * h * 0.028f
                    scaleX = pulse
                    scaleY = pulse
                }
                .drawWithCache {
                    val center = Offset(size.width * 0.84f, size.height * 0.12f)
                    val radius = size.width * 0.74f
                    val brush = Brush.radialGradient(
                        colors = listOf(c.accent.copy(alpha = orbAlpha), Color.Transparent),
                        center = center,
                        radius = radius,
                    )
                    onDrawBehind {
                        drawCircle(brush = brush, radius = radius, center = center)
                    }
                }
        )

        // Cached Orb 2 — mid-left teal accent glow
        Spacer(
            modifier = Modifier
                .fillMaxSize()
                .graphicsLayer {
                    val w = size.width
                    val h = size.height
                    translationX = sin(drift * 0.8f) * w * 0.038f
                    translationY = cos(drift * 0.8f) * h * 0.035f
                }
                .drawWithCache {
                    val center = Offset(size.width * 0.10f, size.height * 0.46f)
                    val radius = size.width * 0.64f
                    val brush = Brush.radialGradient(
                        colors = listOf(c.teal.copy(alpha = orbAlpha * 0.74f), Color.Transparent),
                        center = center,
                        radius = radius,
                    )
                    onDrawBehind {
                        drawCircle(brush = brush, radius = radius, center = center)
                    }
                }
        )

        // Cached Orb 3 — lower-right gold warmth
        Spacer(
            modifier = Modifier
                .fillMaxSize()
                .graphicsLayer {
                    val w = size.width
                    val h = size.height
                    translationX = cos(drift * 1.1f) * w * 0.028f
                    translationY = sin(drift * 1.1f) * h * 0.025f
                }
                .drawWithCache {
                    val center = Offset(size.width * 0.76f, size.height * 0.84f)
                    val radius = size.width * 0.58f
                    val brush = Brush.radialGradient(
                        colors = listOf(c.gold.copy(alpha = orbAlpha * 0.48f), Color.Transparent),
                        center = center,
                        radius = radius,
                    )
                    onDrawBehind {
                        drawCircle(brush = brush, radius = radius, center = center)
                    }
                }
        )

        // Floating Spatial Glass Plane 1 (top-right rotated glass shard)
        Box(
            modifier = Modifier
                .align(Alignment.TopEnd)
                .offset(x = 80.dp, y = 138.dp)
                .size(width = 210.dp, height = 300.dp)
                .graphicsLayer {
                    rotationZ = 16f + sin(drift) * 2.2f
                }
                .clip(RoundedCornerShape(40.dp))
                .background(planeBrush)
                .border(1.dp, planeStroke, RoundedCornerShape(40.dp)),
        )

        // Floating Spatial Glass Plane 2 (bottom-left rotated glass shard)
        Box(
            modifier = Modifier
                .align(Alignment.BottomStart)
                .offset(x = (-76).dp, y = 52.dp)
                .size(width = 188.dp, height = 250.dp)
                .graphicsLayer {
                    rotationZ = -14f + cos(drift) * 2.0f
                }
                .clip(RoundedCornerShape(36.dp))
                .background(planeBrush)
                .border(1.dp, planeStroke.copy(alpha = planeStroke.alpha * 0.75f), RoundedCornerShape(36.dp)),
        )
    }
}

/**
 * Интерактивный 3D-рендер без создания корутин во время перетаскивания пальцем:
 * • Плавная левитация в воздухе
 * • Мгновенный аппаратный 3D-наклон при драге с пружинным возвратом на отпускании
 * • Рефракционная волна и тактильный отклик при нажатии
 */
@Composable
fun SpatialHeroArt(
    @DrawableRes resId: Int,
    modifier: Modifier = Modifier,
    interactive: Boolean = true,
    animateFloat: Boolean = interactive,
    floatAmplitude: Dp = 6.dp,
    onTap: (() -> Unit)? = null,
) {
    val c = LocalUnicColors.current
    val haptic = LocalHapticFeedback.current
    val density = LocalDensity.current
    val scope = rememberCoroutineScope()

    val floatY: Float
    val microTilt: Float
    if (animateFloat) {
        val inf = rememberInfiniteTransition(label = "spatialFloat")
        floatY = inf.animateFloat(
            initialValue = -1f,
            targetValue = 1f,
            animationSpec = infiniteRepeatable(
                animation = tween(durationMillis = 3600, easing = FastOutSlowInEasing),
                repeatMode = RepeatMode.Reverse,
            ),
            label = "floatY",
        ).value
        microTilt = inf.animateFloat(
            initialValue = -1.8f,
            targetValue = 1.8f,
            animationSpec = infiniteRepeatable(
                animation = tween(durationMillis = 5200, easing = FastOutSlowInEasing),
                repeatMode = RepeatMode.Reverse,
            ),
            label = "microTilt",
        ).value
    } else {
        floatY = 0f
        microTilt = 0f
    }

    // Plain float states avoid launching coroutine jobs on every drag pixel
    var isDragging by remember { mutableStateOf(false) }
    var dragRotX by remember { mutableFloatStateOf(0f) }
    var dragRotY by remember { mutableFloatStateOf(0f) }

    val animRotX = remember { Animatable(0f) }
    val animRotY = remember { Animatable(0f) }
    val scaleImpulse = remember { Animatable(1f) }
    val waveRadius = remember { Animatable(0f) }
    val waveAlpha = remember { Animatable(0f) }

    val colorFilter = remember(c.hueDegrees, c.hueSat) { hueFilterFor(c.hueDegrees, c.hueSat) }

    Box(
        contentAlignment = Alignment.Center,
        modifier = modifier
            .drawWithCache {
                val glowCenter = Offset(size.width * 0.46f, size.height * 0.46f)
                val glowRadius = size.minDimension * 0.54f
                val glowBrush = Brush.radialGradient(
                    colors = listOf(
                        c.accentStrong.copy(alpha = if (c.isLight) 0.14f else 0.20f),
                        c.accent.copy(alpha = if (c.isLight) 0.04f else 0.07f),
                        Color.Transparent,
                    ),
                    center = glowCenter,
                    radius = glowRadius,
                )
                onDrawBehind {
                    drawCircle(brush = glowBrush, radius = glowRadius, center = glowCenter)
                }
            }
            .then(
                if (interactive) {
                    Modifier
                        .pointerInput(Unit) {
                            detectDragGestures(
                                onDragStart = {
                                    isDragging = true
                                    dragRotX = animRotX.value
                                    dragRotY = animRotY.value
                                },
                                onDragEnd = {
                                    isDragging = false
                                    scope.launch {
                                        animRotX.snapTo(dragRotX)
                                        animRotX.animateTo(0f, spring(dampingRatio = 0.44f, stiffness = 240f))
                                    }
                                    scope.launch {
                                        animRotY.snapTo(dragRotY)
                                        animRotY.animateTo(0f, spring(dampingRatio = 0.44f, stiffness = 240f))
                                    }
                                },
                                onDragCancel = {
                                    isDragging = false
                                    scope.launch {
                                        animRotX.snapTo(dragRotX)
                                        animRotX.animateTo(0f, spring(0.5f, 280f))
                                    }
                                    scope.launch {
                                        animRotY.snapTo(dragRotY)
                                        animRotY.animateTo(0f, spring(0.5f, 280f))
                                    }
                                },
                                onDrag = { change, dragAmount ->
                                    change.consume()
                                    dragRotY = (dragRotY + dragAmount.x * 0.28f).coerceIn(-26f, 26f)
                                    dragRotX = (dragRotX - dragAmount.y * 0.28f).coerceIn(-26f, 26f)
                                },
                            )
                        }
                        .clickable(
                            interactionSource = remember { MutableInteractionSource() },
                            indication = null,
                        ) {
                            haptic.performHapticFeedback(HapticFeedbackType.TextHandleMove)
                            onTap?.invoke()
                            scope.launch {
                                scaleImpulse.snapTo(1.11f)
                                scaleImpulse.animateTo(1f, spring(dampingRatio = 0.38f, stiffness = 280f))
                            }
                            scope.launch {
                                animRotY.snapTo(18f)
                                animRotY.animateTo(0f, spring(dampingRatio = 0.42f, stiffness = 220f))
                            }
                            scope.launch {
                                waveRadius.snapTo(0.42f)
                                waveAlpha.snapTo(0.75f)
                                launch { waveRadius.animateTo(1.42f, tween(650, easing = FastOutSlowInEasing)) }
                                launch { waveAlpha.animateTo(0f, tween(650)) }
                            }
                        }
                } else Modifier
            )
    ) {
        if (waveAlpha.value > 0.01f) {
            Canvas(modifier = Modifier.fillMaxSize()) {
                val r = (size.minDimension * 0.48f) * waveRadius.value
                drawCircle(
                    color = c.accentStrong.copy(alpha = waveAlpha.value),
                    radius = r,
                    style = Stroke(width = 2.dp.toPx()),
                )
            }
        }

        Image(
            painter = painterResource(resId),
            contentDescription = null,
            contentScale = ContentScale.Fit,
            colorFilter = colorFilter,
            modifier = Modifier
                .fillMaxSize()
                .graphicsLayer {
                    translationY = with(density) { floatAmplitude.toPx() * floatY }
                    rotationZ = microTilt
                    rotationX = if (isDragging) dragRotX else animRotX.value
                    rotationY = if (isDragging) dragRotY else animRotY.value
                    scaleX = scaleImpulse.value
                    scaleY = scaleImpulse.value
                    cameraDistance = 12f * density.density
                },
        )
    }
}

/**
 * Модификатор многослойного Liquid Glass (150°/155° диагональный градиент + спекулярный блик + контур),
 * повторяющий .glass-clear / .glass-frosted / .glass-thin из Mini App.
 */
@Composable
fun Modifier.liquidGlassSurface(
    shape: Shape = RoundedCornerShape(24.dp),
    tier: GlassTier = GlassTier.FROSTED,
    highlightBorder: Boolean = false,
    goldBorder: Boolean = false,
    tintColor: Color? = null,
    borderColorOverride: Color? = null,
): Modifier {
    val c = LocalUnicColors.current
    val borderBrush = when {
        borderColorOverride != null -> Brush.verticalGradient(listOf(c.specularTop, borderColorOverride))
        goldBorder -> Brush.verticalGradient(listOf(c.gold.copy(alpha = 0.65f), c.goldBorder))
        highlightBorder -> Brush.verticalGradient(listOf(c.accentStrong.copy(alpha = 0.55f), c.accentBorder))
        tier == GlassTier.CLEAR -> Brush.verticalGradient(listOf(c.specularTop, c.glassClearBorder, c.border))
        tier == GlassTier.FROSTED -> Brush.verticalGradient(listOf(c.specularTop, c.glassFrostedBorder))
        else -> Brush.verticalGradient(listOf(c.specularTop, c.glassThinBorder))
    }

    return this
        .clip(shape)
        .drawWithCache {
            val diagonalEnd = Offset(size.width * 0.85f, size.height)
            val fillBrush = when {
                tintColor != null -> Brush.linearGradient(
                    colors = if (c.isLight) {
                        listOf(
                            tintColor.copy(alpha = 0.13f),
                            Color.White.copy(alpha = 0.84f),
                            c.glassFrostedBottom,
                        )
                    } else {
                        listOf(
                            tintColor.copy(alpha = 0.17f),
                            c.surface.copy(alpha = 0.54f),
                            c.glassFrostedBottom,
                        )
                    },
                    start = Offset.Zero,
                    end = diagonalEnd,
                )
                tier == GlassTier.CLEAR -> Brush.linearGradient(
                    colorStops = arrayOf(
                        0f to c.glassClearTop,
                        0.46f to c.glassClearMid,
                        1f to c.glassClearBottom,
                    ),
                    start = Offset.Zero,
                    end = diagonalEnd,
                )
                tier == GlassTier.FROSTED -> Brush.linearGradient(
                    colorStops = arrayOf(
                        0f to c.glassFrostedTop,
                        0.48f to c.glassFrostedMid,
                        1f to c.glassFrostedBottom,
                    ),
                    start = Offset.Zero,
                    end = diagonalEnd,
                )
                else -> Brush.linearGradient(
                    colors = listOf(
                        c.glassThinBg,
                        c.glassThinBg.copy(alpha = (c.glassThinBg.alpha * 0.90f)),
                    ),
                    start = Offset.Zero,
                    end = diagonalEnd,
                )
            }

            // 118° diagonal specular sheen (Mini App ::before highlight)
            val sheenBrush = Brush.linearGradient(
                colorStops = arrayOf(
                    0f to c.specularLine,
                    0.38f to Color.Transparent,
                ),
                start = Offset.Zero,
                end = Offset(size.width * 0.72f, size.height * 0.55f),
            )

            // Subtle bottom accent refraction glow on CLEAR Hero glass
            val bottomGlowBrush = if (tier == GlassTier.CLEAR) {
                Brush.radialGradient(
                    colors = listOf(
                        (tintColor ?: c.accentStrong).copy(alpha = if (c.isLight) 0.08f else 0.14f),
                        Color.Transparent,
                    ),
                    center = Offset(size.width * 0.5f, size.height * 1.05f),
                    radius = size.width * 0.65f,
                )
            } else null

            onDrawBehind {
                drawRect(brush = fillBrush)
                if (tier != GlassTier.THIN) {
                    drawRect(brush = sheenBrush)
                }
                if (bottomGlowBrush != null) {
                    drawRect(brush = bottomGlowBrush)
                }
            }
        }
        .border(1.dp, borderBrush, shape)
}

/**
 * 3-уровневый Liquid Glass (Clear / Frosted / Thin) с диагональным бликом, полупрозрачной глубиной и пружинным нажатием.
 */
@Composable
fun GlassCard(
    modifier: Modifier = Modifier,
    cornerRadius: Dp = 24.dp,
    tier: GlassTier = GlassTier.FROSTED,
    highlightBorder: Boolean = false,
    goldBorder: Boolean = false,
    tintColor: Color? = null,
    borderColorOverride: Color? = null,
    onClick: (() -> Unit)? = null,
    content: @Composable ColumnScope.() -> Unit,
) {
    val shape = RoundedCornerShape(cornerRadius)
    val interactiveMod = if (onClick != null) {
        Modifier.bounceClick(pressedScale = 0.975f, onClick = onClick)
    } else Modifier

    Column(
        modifier = modifier
            .then(interactiveMod)
            .liquidGlassSurface(
                shape = shape,
                tier = tier,
                highlightBorder = highlightBorder,
                goldBorder = goldBorder,
                tintColor = tintColor,
                borderColorOverride = borderColorOverride,
            ),
        content = content,
    )
}

/**
 * Пульсирующая зелёная/золотая живая точка с расходящимся ореолом.
 */
@Composable
fun LivePulseDot(
    color: Color,
    size: Dp = 8.dp,
    modifier: Modifier = Modifier,
) {
    val inf = rememberInfiniteTransition(label = "pulseDot")
    val haloScale by inf.animateFloat(
        initialValue = 1f,
        targetValue = 2.4f,
        animationSpec = infiniteRepeatable(
            animation = tween(durationMillis = 1500, easing = FastOutSlowInEasing),
            repeatMode = RepeatMode.Restart,
        ),
        label = "haloScale",
    )
    val haloAlpha by inf.animateFloat(
        initialValue = 0.62f,
        targetValue = 0f,
        animationSpec = infiniteRepeatable(
            animation = tween(durationMillis = 1500, easing = FastOutSlowInEasing),
            repeatMode = RepeatMode.Restart,
        ),
        label = "haloAlpha",
    )

    Box(
        contentAlignment = Alignment.Center,
        modifier = modifier.size(size * 2.2f),
    ) {
        Box(
            modifier = Modifier
                .size(size)
                .graphicsLayer {
                    scaleX = haloScale
                    scaleY = haloScale
                    alpha = haloAlpha
                }
                .clip(CircleShape)
                .background(color),
        )
        Box(
            modifier = Modifier
                .size(size)
                .clip(CircleShape)
                .background(color),
        )
    }
}

/**
 * Живая шкала прогресса со световым бликом (shimmer sweep) поверх заполненной части.
 */
@Composable
fun ShimmerProgressBar(
    progress: Float,
    fillColor: Color,
    trackColor: Color,
    height: Dp = 6.dp,
    shimmer: Boolean = true,
    modifier: Modifier = Modifier,
) {
    val animatedProgress by animateFloatAsState(
        targetValue = progress.coerceIn(0f, 1f),
        animationSpec = spring(dampingRatio = 0.85f, stiffness = Spring.StiffnessLow),
        label = "shimmerProgress",
    )

    Box(
        modifier = modifier
            .fillMaxWidth()
            .height(height)
            .clip(RoundedCornerShape(999.dp))
            .background(trackColor),
    ) {
        if (animatedProgress > 0.005f) {
            Box(
                modifier = Modifier
                    .fillMaxHeight()
                    .fillMaxWidth(animatedProgress)
                    .clip(RoundedCornerShape(999.dp))
                    .background(fillColor),
            ) {
                if (shimmer) {
                    ShimmerSheenLayer()
                }
            }
        }
    }
}

@Composable
private fun BoxScope.ShimmerSheenLayer() {
    val inf = rememberInfiniteTransition(label = "barShimmer")
    val sheenPos by inf.animateFloat(
        initialValue = -0.45f,
        targetValue = 1.15f,
        animationSpec = infiniteRepeatable(
            animation = tween(durationMillis = 2200, easing = LinearEasing),
            repeatMode = RepeatMode.Restart,
        ),
        label = "sheenPos",
    )
    val density = LocalDensity.current
    BoxWithConstraints(modifier = Modifier.matchParentSize()) {
        val barWidthPx = with(density) { maxWidth.toPx() }
        Spacer(
            modifier = Modifier
                .fillMaxHeight()
                .fillMaxWidth(0.42f)
                .graphicsLayer {
                    translationX = sheenPos * barWidthPx
                }
                .drawWithCache {
                    val brush = Brush.horizontalGradient(
                        colors = listOf(
                            Color.Transparent,
                            Color.White.copy(alpha = 0.44f),
                            Color.Transparent,
                        )
                    )
                    onDrawBehind { drawRect(brush = brush) }
                }
        )
    }
}

/**
 * Плавающая нижняя стеклянная панель навигации с аппаратным пружинным бегунком (translationX).
 */
@Composable
fun FloatingGlassTabBar(
    selectedTab: MainTab,
    onSelect: (MainTab) -> Unit,
    modifier: Modifier = Modifier,
) {
    val c = LocalUnicColors.current
    val haptic = LocalHapticFeedback.current
    val density = LocalDensity.current
    val tabs = MainTab.entries
    val selectedIndex = tabs.indexOf(selectedTab).coerceAtLeast(0)
    val dockShape = RoundedCornerShape(36.dp)
    val pillShape = RoundedCornerShape(30.dp)

    BoxWithConstraints(
        modifier = modifier
            .widthIn(max = 356.dp)
            .fillMaxWidth()
            .padding(horizontal = 18.dp)
            .navigationBarsPadding()
            .padding(bottom = 14.dp)
            .shadow(
                elevation = if (c.isLight) 16.dp else 26.dp,
                shape = dockShape,
                ambientColor = c.deep.copy(alpha = if (c.isLight) 0.24f else 0.72f),
                spotColor = c.deep.copy(alpha = if (c.isLight) 0.26f else 0.78f),
            )
            .clip(dockShape)
            .drawWithCache {
                val bgBrush = Brush.linearGradient(
                    colorStops = arrayOf(
                        0f to c.glassDockTop,
                        0.52f to c.glassDockMid,
                        1f to c.glassDockBottom,
                    ),
                    start = Offset.Zero,
                    end = Offset(size.width * 0.7f, size.height),
                )
                val sheenBrush = Brush.linearGradient(
                    colorStops = arrayOf(
                        0f to c.specularLine,
                        0.36f to Color.Transparent,
                    ),
                    start = Offset.Zero,
                    end = Offset(size.width * 0.5f, size.height),
                )
                onDrawBehind {
                    drawRect(brush = bgBrush)
                    drawRect(brush = sheenBrush)
                }
            }
            .border(1.dp, Brush.verticalGradient(listOf(c.specularTop, c.glassDockBorder)), dockShape)
            .padding(5.dp),
    ) {
        val itemWidth = maxWidth / tabs.size
        val pillOffsetPx by animateFloatAsState(
            targetValue = with(density) { (itemWidth * selectedIndex).toPx() },
            animationSpec = spring(
                dampingRatio = 0.70f,
                stiffness = 390f,
            ),
            label = "tabGliderPx",
        )

        Box(
            modifier = Modifier
                .graphicsLayer { translationX = pillOffsetPx }
                .width(itemWidth)
                .height(52.dp)
                .clip(pillShape)
                .background(
                    Brush.verticalGradient(
                        listOf(c.accent, c.deep)
                    )
                )
                .border(1.dp, Color.White.copy(alpha = 0.34f), pillShape),
        )

        Row(modifier = Modifier.fillMaxWidth()) {
            tabs.forEach { tab ->
                val isSelected = tab == selectedTab
                val iconScale by animateFloatAsState(
                    targetValue = if (isSelected) 1.10f else 1f,
                    animationSpec = spring(dampingRatio = 0.65f, stiffness = 420f),
                    label = "tabIconScale",
                )
                val contentColor = if (isSelected) Color.White else c.muted
                val icon = when (tab) {
                    MainTab.SCHEDULE -> Icons.Rounded.CalendarMonth
                    MainTab.EXAMS -> Icons.Rounded.FactCheck
                    MainTab.PROFILE -> Icons.Rounded.Person
                }

                Column(
                    horizontalAlignment = Alignment.CenterHorizontally,
                    verticalArrangement = Arrangement.Center,
                    modifier = Modifier
                        .weight(1f)
                        .height(52.dp)
                        .clip(pillShape)
                        .bounceClick(pressedScale = 0.94f) {
                            haptic.performHapticFeedback(HapticFeedbackType.TextHandleMove)
                            onSelect(tab)
                        },
                ) {
                    Icon(
                        imageVector = icon,
                        contentDescription = tab.title,
                        tint = contentColor,
                        modifier = Modifier
                            .size(21.dp)
                            .graphicsLayer {
                                scaleX = iconScale
                                scaleY = iconScale
                            },
                    )
                    Spacer(Modifier.height(3.dp))
                    Text(
                        text = tab.title,
                        color = contentColor,
                        fontSize = 11.sp,
                        fontWeight = if (isSelected) FontWeight.Bold else FontWeight.Medium,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis,
                    )
                }
            }
        }
    }
}

/**
 * Упругий сегментированный переключатель с аппаратным сдвигом бегунка (zero relayout on slide).
 */
@Composable
fun GlassSegmentedControl(
    options: List<String>,
    selectedIndex: Int,
    onSelect: (Int) -> Unit,
    modifier: Modifier = Modifier,
) {
    val c = LocalUnicColors.current
    val haptic = LocalHapticFeedback.current
    val density = LocalDensity.current
    val pillShape = RoundedCornerShape(999.dp)

    BoxWithConstraints(
        modifier = modifier
            .clip(pillShape)
            .background(c.glassThinBg)
            .border(1.dp, Brush.verticalGradient(listOf(c.specularTop, c.glassThinBorder)), pillShape)
            .padding(4.dp),
    ) {
        val segWidth = maxWidth / options.size.coerceAtLeast(1)
        val thumbOffsetPx by animateFloatAsState(
            targetValue = with(density) { (segWidth * selectedIndex.coerceIn(0, (options.size - 1).coerceAtLeast(0))).toPx() },
            animationSpec = spring(dampingRatio = 0.72f, stiffness = 420f),
            label = "segThumbPx",
        )
        Box(
            modifier = Modifier
                .graphicsLayer { translationX = thumbOffsetPx }
                .width(segWidth)
                .height(34.dp)
                .clip(pillShape)
                .background(Brush.verticalGradient(listOf(c.accent, c.deep)))
                .border(1.dp, Color.White.copy(alpha = 0.28f), pillShape),
        )
        Row(modifier = Modifier.fillMaxWidth()) {
            options.forEachIndexed { idx, label ->
                val active = idx == selectedIndex
                Box(
                    contentAlignment = Alignment.Center,
                    modifier = Modifier
                        .weight(1f)
                        .height(34.dp)
                        .clip(pillShape)
                        .clickable(
                            interactionSource = remember { MutableInteractionSource() },
                            indication = null,
                        ) {
                            haptic.performHapticFeedback(HapticFeedbackType.TextHandleMove)
                            onSelect(idx)
                        },
                ) {
                    Text(
                        text = label,
                        color = if (active) Color.White else c.muted,
                        fontSize = 13.sp,
                        fontWeight = if (active) FontWeight.Bold else FontWeight.Medium,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis,
                    )
                }
            }
        }
    }
}

private data class SnowSeed(
    val baseX: Float,
    val speed: Float,
    val dpSize: Float,
    val color: Color,
)

private val SNOW_SEEDS = List(16) { i ->
    SnowSeed(
        baseX = 0.04f + (i * 0.06f) % 0.92f,
        speed = 1f + (i % 3) * 0.35f,
        dpSize = 1.7f + (i % 3) * 1.0f,
        color = Color.White.copy(alpha = 0.56f - (i % 3) * 0.12f),
    )
}

private data class BurstRay(
    val cosA: Float,
    val sinA: Float,
    val distMultiplier: Float,
    val colorSlot: Int,
)

private val BURST_RAYS = List(16) { i ->
    val angle = (2 * PI * i / 16) - PI / 2
    BurstRay(
        cosA = cos(angle).toFloat(),
        sinA = sin(angle).toFloat(),
        distMultiplier = 1f + (i % 3) * 0.18f,
        colorSlot = i % 3,
    )
}

/**
 * Нативный снегопад на Canvas для зимнего баннера.
 */
@Composable
fun HolidaySnowCanvas(modifier: Modifier = Modifier) {
    val density = LocalDensity.current
    val radiiPx = remember(density) {
        FloatArray(SNOW_SEEDS.size) { i -> with(density) { SNOW_SEEDS[i].dpSize.dp.toPx() } }
    }
    val inf = rememberInfiniteTransition(label = "snow")
    val progress by inf.animateFloat(
        initialValue = 0f,
        targetValue = 1f,
        animationSpec = infiniteRepeatable(tween(9000, easing = LinearEasing), RepeatMode.Restart),
        label = "snowTick",
    )
    Canvas(modifier = modifier.fillMaxSize()) {
        for (i in SNOW_SEEDS.indices) {
            val seed = SNOW_SEEDS[i]
            val xRatio = seed.baseX + sin((progress * 2 * PI + i).toDouble()).toFloat() * 0.022f
            val yRatio = ((progress * seed.speed + i * 0.13f) % 1.12f) - 0.06f
            drawCircle(
                color = seed.color,
                radius = radiiPx[i],
                center = Offset(size.width * xRatio, size.height * yRatio),
            )
        }
    }
}

/**
 * Взрыв 16 частиц + звёздное кольцо Юника прямо в координатах касания!
 */
@Composable
fun UnicBurstOverlay(
    burstKey: Long,
    originXRatio: Float = 0.5f,
    originYRatio: Float = 0.24f,
    modifier: Modifier = Modifier,
) {
    val c = LocalUnicColors.current
    if (burstKey == 0L) return

    val density = LocalDensity.current
    val maxRPx = remember(density) { with(density) { 136.dp.toPx() } }

    val progress = remember(burstKey) { Animatable(0f) }
    LaunchedEffect(burstKey) {
        progress.snapTo(0f)
        progress.animateTo(1f, tween(980, easing = FastOutSlowInEasing))
    }

    val p = progress.value
    if (p >= 0.99f) return

    Canvas(modifier = modifier.fillMaxSize()) {
        val origin = Offset(size.width * originXRatio, size.height * originYRatio)
        val alphaFactor = (1f - p).coerceIn(0f, 1f)
        val baseDist = maxRPx * (0.18f + 0.82f * p)
        val strokePx = (3f - 2f * p).dp.toPx()
        val dotRadiusPx = (4.8f - 2.6f * p).dp.toPx()

        // Expanding golden halo ring
        drawCircle(
            color = c.gold.copy(alpha = 0.72f * alphaFactor),
            radius = maxRPx * 0.72f * p,
            center = origin,
            style = Stroke(width = strokePx),
        )

        for (i in BURST_RAYS.indices) {
            val ray = BURST_RAYS[i]
            val dist = baseDist * ray.distMultiplier
            val pos = Offset(
                x = origin.x + ray.cosA * dist,
                y = origin.y + ray.sinA * dist,
            )
            val dotColor = when (ray.colorSlot) {
                0 -> c.gold
                1 -> c.accentStrong
                else -> c.teal
            }
            drawCircle(
                color = dotColor.copy(alpha = alphaFactor),
                radius = dotRadiusPx,
                center = pos,
            )
        }
    }
}
