package by.bteu.unic.ui.motion

import androidx.annotation.DrawableRes
import androidx.compose.animation.core.*
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.gestures.detectDragGestures
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.CalendarMonth
import androidx.compose.material.icons.rounded.FactCheck
import androidx.compose.material.icons.rounded.Person
import androidx.compose.material3.Icon
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.shadow
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.graphics.drawscope.rotate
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

/**
 * Полноэкранный живой космический фон: дышащие градиентные орбы + парящие стеклянные плоскости.
 * Реагирует на активную палитру и плавно смещается без тормозов WebView.
 */
@Composable
fun CosmicAmbientBackground(
    parallaxOffset: Float = 0f,
    modifier: Modifier = Modifier,
) {
    val c = LocalUnicColors.current
    val inf = rememberInfiniteTransition(label = "cosmicBg")
    val drift by inf.animateFloat(
        initialValue = 0f,
        targetValue = (2 * PI).toFloat(),
        animationSpec = infiniteRepeatable(
            animation = tween(durationMillis = 16000, easing = LinearEasing),
            repeatMode = RepeatMode.Restart,
        ),
        label = "drift",
    )
    val pulse by inf.animateFloat(
        initialValue = 0.92f,
        targetValue = 1.08f,
        animationSpec = infiniteRepeatable(
            animation = tween(durationMillis = 7000, easing = FastOutSlowInEasing),
            repeatMode = RepeatMode.Reverse,
        ),
        label = "pulse",
    )

    Canvas(
        modifier = modifier
            .fillMaxSize()
            .background(c.bg)
    ) {
        val w = size.width
        val h = size.height
        val orbAlpha = if (c.isLight) 0.22f else 0.34f

        // Orb 1 — top-right accent glow
        val o1Center = Offset(
            x = w * 0.84f + cos(drift) * w * 0.05f,
            y = h * 0.14f + sin(drift) * h * 0.03f + parallaxOffset * 0.12f,
        )
        drawCircle(
            brush = Brush.radialGradient(
                colors = listOf(c.accent.copy(alpha = orbAlpha), Color.Transparent),
                center = o1Center,
                radius = w * 0.72f * pulse,
            ),
            radius = w * 0.72f * pulse,
            center = o1Center,
        )

        // Orb 2 — mid-left teal/strong accent
        val o2Center = Offset(
            x = w * 0.12f + sin(drift * 0.8f) * w * 0.04f,
            y = h * 0.48f + cos(drift * 0.8f) * h * 0.04f - parallaxOffset * 0.08f,
        )
        drawCircle(
            brush = Brush.radialGradient(
                colors = listOf(c.teal.copy(alpha = orbAlpha * 0.72f), Color.Transparent),
                center = o2Center,
                radius = w * 0.62f,
            ),
            radius = w * 0.62f,
            center = o2Center,
        )

        // Orb 3 — lower-right gold warmth
        val o3Center = Offset(
            x = w * 0.76f + cos(drift * 1.1f) * w * 0.03f,
            y = h * 0.84f + sin(drift * 1.1f) * h * 0.03f,
        )
        drawCircle(
            brush = Brush.radialGradient(
                colors = listOf(c.gold.copy(alpha = orbAlpha * 0.45f), Color.Transparent),
                center = o3Center,
                radius = w * 0.56f,
            ),
            radius = w * 0.56f,
            center = o3Center,
        )

        // Floating Spatial Glass Planes
        val planeFill = c.accentStrong.copy(alpha = if (c.isLight) 0.06f else 0.045f)
        val planeStroke = c.borderStrong.copy(alpha = if (c.isLight) 0.18f else 0.12f)

        rotate(degrees = 16f + sin(drift) * 2f, pivot = Offset(w * 0.96f, h * 0.28f)) {
            val topLeft = Offset(w * 0.78f, h * 0.18f)
            val rectSize = Size(w * 0.52f, w * 0.76f)
            drawRoundRect(
                color = planeFill,
                topLeft = topLeft,
                size = rectSize,
                cornerRadius = CornerRadius(42.dp.toPx(), 42.dp.toPx()),
            )
            drawRoundRect(
                color = planeStroke,
                topLeft = topLeft,
                size = rectSize,
                cornerRadius = CornerRadius(42.dp.toPx(), 42.dp.toPx()),
                style = androidx.compose.ui.graphics.drawscope.Stroke(width = 1.dp.toPx()),
            )
        }

        rotate(degrees = -14f + cos(drift) * 2f, pivot = Offset(w * 0.04f, h * 0.78f)) {
            val topLeft = Offset(-w * 0.22f, h * 0.66f)
            val rectSize = Size(w * 0.46f, w * 0.62f)
            drawRoundRect(
                color = planeFill,
                topLeft = topLeft,
                size = rectSize,
                cornerRadius = CornerRadius(38.dp.toPx(), 38.dp.toPx()),
            )
        }
    }
}

/**
 * Интерактивный 3D-рендер с нативной физикой:
 * • Плавная левитация в воздухе
 * • 3D-наклон (perspective rotationX / rotationY) при перетаскивании пальцем с упругим возвратом spring()
 * • Рефракционная волна и тактильная отдача при нажатии
 */
@Composable
fun SpatialHeroArt(
    @DrawableRes resId: Int,
    modifier: Modifier = Modifier,
    interactive: Boolean = true,
    floatAmplitude: Dp = 6.dp,
    onTap: (() -> Unit)? = null,
) {
    val c = LocalUnicColors.current
    val haptic = LocalHapticFeedback.current
    val density = LocalDensity.current
    val scope = rememberCoroutineScope()

    val inf = rememberInfiniteTransition(label = "spatialFloat")
    val floatY by inf.animateFloat(
        initialValue = -1f,
        targetValue = 1f,
        animationSpec = infiniteRepeatable(
            animation = tween(durationMillis = 3600, easing = FastOutSlowInEasing),
            repeatMode = RepeatMode.Reverse,
        ),
        label = "floatY",
    )
    val microTilt by inf.animateFloat(
        initialValue = -1.8f,
        targetValue = 1.8f,
        animationSpec = infiniteRepeatable(
            animation = tween(durationMillis = 5200, easing = FastOutSlowInEasing),
            repeatMode = RepeatMode.Reverse,
        ),
        label = "microTilt",
    )

    val rotX = remember { Animatable(0f) }
    val rotY = remember { Animatable(0f) }
    val scaleImpulse = remember { Animatable(1f) }
    val waveRadius = remember { Animatable(0f) }
    val waveAlpha = remember { Animatable(0f) }

    val colorFilter = remember(c.hueDegrees, c.hueSat) { hueFilterFor(c.hueDegrees, c.hueSat) }

    Box(
        contentAlignment = Alignment.Center,
        modifier = modifier
            .then(
                if (interactive) {
                    Modifier
                        .pointerInput(Unit) {
                            detectDragGestures(
                                onDragEnd = {
                                    scope.launch {
                                        rotX.animateTo(0f, spring(dampingRatio = 0.42f, stiffness = 240f))
                                    }
                                    scope.launch {
                                        rotY.animateTo(0f, spring(dampingRatio = 0.42f, stiffness = 240f))
                                    }
                                },
                                onDragCancel = {
                                    scope.launch { rotX.animateTo(0f, spring(0.5f, 300f)) }
                                    scope.launch { rotY.animateTo(0f, spring(0.5f, 300f)) }
                                },
                                onDrag = { change, dragAmount ->
                                    change.consume()
                                    scope.launch {
                                        rotY.snapTo((rotY.value + dragAmount.x * 0.28f).coerceIn(-26f, 26f))
                                        rotX.snapTo((rotX.value - dragAmount.y * 0.28f).coerceIn(-26f, 26f))
                                    }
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
                                scaleImpulse.snapTo(1.10f)
                                scaleImpulse.animateTo(1f, spring(dampingRatio = 0.38f, stiffness = 280f))
                            }
                            scope.launch {
                                rotY.snapTo(16f)
                                rotY.animateTo(0f, spring(dampingRatio = 0.42f, stiffness = 220f))
                            }
                            scope.launch {
                                waveRadius.snapTo(0.42f)
                                waveAlpha.snapTo(0.75f)
                                launch { waveRadius.animateTo(1.38f, tween(650, easing = FastOutSlowInEasing)) }
                                launch { waveAlpha.animateTo(0f, tween(650)) }
                            }
                        }
                } else Modifier
            )
    ) {
        // Soft refractive wave rings on tap
        if (waveAlpha.value > 0.01f) {
            Canvas(modifier = Modifier.fillMaxSize()) {
                val r = (size.minDimension * 0.48f) * waveRadius.value
                drawCircle(
                    color = c.accentStrong.copy(alpha = waveAlpha.value),
                    radius = r,
                    style = androidx.compose.ui.graphics.drawscope.Stroke(width = 2.dp.toPx()),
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
                    rotationX = rotX.value
                    rotationY = rotY.value
                    scaleX = scaleImpulse.value
                    scaleY = scaleImpulse.value
                    cameraDistance = 12f * density.density
                },
        )
    }
}

/**
 * Стеклянная карточка с тонким верхним бликом и тонкой границей.
 */
@Composable
fun GlassCard(
    modifier: Modifier = Modifier,
    cornerRadius: Dp = 24.dp,
    highlightBorder: Boolean = false,
    onClick: (() -> Unit)? = null,
    content: @Composable ColumnScope.() -> Unit,
) {
    val c = LocalUnicColors.current
    val shape = RoundedCornerShape(cornerRadius)
    val borderColor = if (highlightBorder) c.accentBorder else c.border

    Surface(
        modifier = modifier
            .then(if (onClick != null) Modifier.clip(shape).clickable(onClick = onClick) else Modifier),
        shape = shape,
        color = c.surfaceGlass,
        border = BorderStroke(1.dp, borderColor),
        tonalElevation = 0.dp,
    ) {
        Column(content = content)
    }
}

/**
 * Плавающая нижняя стеклянная панель навигации с пружинным индикатором-пилюлей.
 */
@Composable
fun FloatingGlassTabBar(
    selectedTab: MainTab,
    onSelect: (MainTab) -> Unit,
    modifier: Modifier = Modifier,
) {
    val c = LocalUnicColors.current
    val haptic = LocalHapticFeedback.current
    val tabs = MainTab.entries
    val selectedIndex = tabs.indexOf(selectedTab).coerceAtLeast(0)

    BoxWithConstraints(
        modifier = modifier
            .widthIn(max = 368.dp)
            .fillMaxWidth()
            .padding(horizontal = 16.dp)
            .navigationBarsPadding()
            .padding(bottom = 12.dp)
            .shadow(
                elevation = if (c.isLight) 16.dp else 24.dp,
                shape = RoundedCornerShape(32.dp),
                ambientColor = c.deep.copy(alpha = 0.55f),
                spotColor = c.deep.copy(alpha = 0.65f),
            )
            .clip(RoundedCornerShape(32.dp))
            .background(
                Brush.verticalGradient(
                    listOf(
                        c.surfaceStrong.copy(alpha = if (c.isLight) 0.94f else 0.90f),
                        c.surface.copy(alpha = if (c.isLight) 0.90f else 0.86f),
                    )
                )
            )
            .border(1.dp, c.borderStrong, RoundedCornerShape(32.dp))
            .padding(5.dp),
    ) {
        val itemWidth = maxWidth / tabs.size
        val pillOffset by animateDpAsState(
            targetValue = itemWidth * selectedIndex,
            animationSpec = spring(
                dampingRatio = Spring.DampingRatioMediumBouncy,
                stiffness = Spring.StiffnessMedium,
            ),
            label = "tabGlider",
        )

        // Sliding pill indicator
        Box(
            modifier = Modifier
                .offset(x = pillOffset)
                .width(itemWidth)
                .height(54.dp)
                .clip(RoundedCornerShape(26.dp))
                .background(
                    Brush.verticalGradient(
                        listOf(c.accentStrong.copy(alpha = if (c.isLight) 0.95f else 0.92f), c.accent)
                    )
                )
                .border(1.dp, Color.White.copy(alpha = 0.28f), RoundedCornerShape(26.dp)),
        )

        Row(modifier = Modifier.fillMaxWidth()) {
            tabs.forEach { tab ->
                val isSelected = tab == selectedTab
                val iconScale by animateFloatAsState(
                    targetValue = if (isSelected) 1.12f else 1f,
                    animationSpec = spring(dampingRatio = Spring.DampingRatioMediumBouncy),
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
                        .height(54.dp)
                        .clip(RoundedCornerShape(26.dp))
                        .clickable(
                            interactionSource = remember { MutableInteractionSource() },
                            indication = null,
                        ) {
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
                    Spacer(Modifier.height(2.dp))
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
 * Упругий сегментированный переключатель с пружинным бегунком.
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
    BoxWithConstraints(
        modifier = modifier
            .clip(RoundedCornerShape(999.dp))
            .background(c.surfaceGlass)
            .border(1.dp, c.border, RoundedCornerShape(999.dp))
            .padding(3.dp),
    ) {
        val segWidth = maxWidth / options.size.coerceAtLeast(1)
        val thumbOffset by animateDpAsState(
            targetValue = segWidth * selectedIndex.coerceIn(0, (options.size - 1).coerceAtLeast(0)),
            animationSpec = spring(dampingRatio = 0.72f, stiffness = 420f),
            label = "segThumb",
        )
        Box(
            modifier = Modifier
                .offset(x = thumbOffset)
                .width(segWidth)
                .height(34.dp)
                .clip(RoundedCornerShape(999.dp))
                .background(Brush.horizontalGradient(listOf(c.accent, c.accentStrong))),
        )
        Row(modifier = Modifier.fillMaxWidth()) {
            options.forEachIndexed { idx, label ->
                val active = idx == selectedIndex
                Box(
                    contentAlignment = Alignment.Center,
                    modifier = Modifier
                        .weight(1f)
                        .height(34.dp)
                        .clip(RoundedCornerShape(999.dp))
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

/**
 * Нативный снегопад на Canvas для зимнего баннера.
 */
@Composable
fun HolidaySnowCanvas(modifier: Modifier = Modifier) {
    val inf = rememberInfiniteTransition(label = "snow")
    val progress by inf.animateFloat(
        initialValue = 0f,
        targetValue = 1f,
        animationSpec = infiniteRepeatable(tween(9000, easing = LinearEasing), RepeatMode.Restart),
        label = "snowTick",
    )
    Canvas(modifier = modifier.fillMaxSize()) {
        for (i in 0 until 14) {
            val speed = 1f + (i % 3) * 0.35f
            val xRatio = (0.04f + i * 0.068f) + sin((progress * 2 * PI + i).toDouble()).toFloat() * 0.02f
            val yRatio = ((progress * speed + i * 0.13f) % 1.1f) - 0.05f
            val radius = (1.8f + (i % 3) * 1.1f).dp.toPx()
            drawCircle(
                color = Color.White.copy(alpha = 0.55f - (i % 3) * 0.12f),
                radius = radius,
                center = Offset(size.width * xRatio, size.height * yRatio),
            )
        }
    }
}

/**
 * Взрыв 16 частиц Юника в точке экрана при открытии пасхалки.
 */
@Composable
fun UnicBurstOverlay(
    burstKey: Long,
    modifier: Modifier = Modifier,
) {
    val c = LocalUnicColors.current
    if (burstKey == 0L) return

    val progress = remember(burstKey) { Animatable(0f) }
    LaunchedEffect(burstKey) {
        progress.snapTo(0f)
        progress.animateTo(1f, tween(950, easing = FastOutSlowInEasing))
    }

    val p = progress.value
    if (p >= 0.99f) return

    Canvas(modifier = modifier.fillMaxSize()) {
        val origin = Offset(size.width * 0.5f, size.height * 0.24f)
        val maxR = 128.dp.toPx()
        for (i in 0 until 16) {
            val angle = (2 * PI * i / 16) - PI / 2
            val dist = maxR * (0.2f + 0.8f * p) * (1f + (i % 3) * 0.18f)
            val pos = Offset(
                x = origin.x + (cos(angle) * dist).toFloat(),
                y = origin.y + (sin(angle) * dist).toFloat(),
            )
            val dotColor = when (i % 3) {
                0 -> c.gold
                1 -> c.accentStrong
                else -> c.teal
            }
            drawCircle(
                color = dotColor.copy(alpha = (1f - p).coerceIn(0f, 1f)),
                radius = (4.5f - 2.5f * p).dp.toPx(),
                center = pos,
            )
        }
    }
}
