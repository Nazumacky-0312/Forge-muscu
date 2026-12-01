"""Original Forge-specific Kimorel exercise motions (CC0-1.0)."""
import math

EXERCISES = (
    "forge-shrug-dumbbell",
    "forge-shrug-barbell",
    "forge-shrug-band",
    "forge-prone-ytw",
    "forge-farmer-carry",
    "forge-towel-wring",
    "forge-suitcase-carry",
)

PALM = {"left": (.02, -.055, .005), "right": (-.02, -.055, .005)}


def _smooth(a, b, t):
    t = max(0.0, min(1.0, t))
    t = t * t * (3 - 2 * t)
    return tuple(x + (y - x) * t for x, y in zip(a, b))


def _hands(bones, result, k, targets, rotation, poles=None):
    poles = poles or ((1, -1, 0), (-1, -1, 0))
    for arm, sign, target, pole, side in (
        (12, 1, targets[0], poles[0], "left"),
        (15, -1, targets[1], poles[1], "right"),
    ):
        goal = k.sub(target, k.rotate(PALM[side], rotation))
        k.limb(bones, result, arm, goal, pole, rotation)


def _walking_pose(bones, phase, result, k):
    bob = .018 * (1 - math.cos(2 * phase)) / 2
    result[1] = ((0, .95 + bob, 0), k.axis_z(.012 * math.sin(phase)))
    for leg, sign, offset in ((6, 1, 0), (9, -1, math.pi)):
        step = phase + offset
        stride = .10 * math.sin(step)
        lift = .045 * max(0, math.sin(step))
        target = (sign * .145, .10 + lift, .035 + stride)
        k.limb(bones, result, leg, target, (0, 0, 1 if math.cos(step) >= 0 else -1))


def pose(bones, time, exercise, k, squat_pose=None):
    phase = 2 * math.pi * time / 4
    amount = (1 - math.cos(phase)) / 2
    wave = math.sin(phase)
    result = {18: (None, k.IDENTITY), 19: (None, k.IDENTITY)}

    if exercise in ("forge-shrug-dumbbell", "forge-shrug-barbell", "forge-shrug-band"):
        for clavicle, sign in ((18, 1), (19, -1)):
            rest = k.sub(bones[clavicle][2], bones[3][2])
            result[clavicle] = (
                k.add(rest, (0, .045 * amount, 0)),
                k.axis_z(sign * .10 * amount),
            )
        k.hanging_arms(bones, result)
        if exercise == "forge-shrug-barbell":
            hand_rotation = k.axis_x(-math.pi / 2)
            _hands(
                bones, result, k,
                [(.33, .96 + .045 * amount, .04), (-.33, .96 + .045 * amount, .04)],
                hand_rotation,
            )
        elif exercise == "forge-shrug-band":
            hand_rotation = k.axis_x(-math.pi / 2)
            _hands(
                bones, result, k,
                [(.095, 1.0 + .045 * amount, .04), (-.095, 1.0 + .045 * amount, .04)],
                hand_rotation,
            )
        return result

    if exercise in ("forge-farmer-carry", "forge-suitcase-carry"):
        _walking_pose(bones, phase, result, k)
        if exercise == "forge-suitcase-carry":
            # A single load on the right is counterbalanced by a small leftward trunk lean.
            result[1] = ((.018, .95 + .018 * (1 - math.cos(2 * phase)) / 2, 0),
                         k.axis_z(-.045))
        k.hanging_arms(bones, result)
        return result

    if exercise == "forge-prone-ytw":
        # Prone on the floor, head toward +Z. Three controlled arm paths: Y, T, W.
        prone = k.axis_x(math.pi / 2)
        result[1] = ((0, .15, 0), prone)
        result[2] = (None, k.axis_x(.035 * math.sin(phase)))
        result[3] = (None, k.axis_x(.025 * math.sin(phase)))
        cycle = (time % 4) / 4 * 3
        segment = int(cycle)
        fraction = cycle - segment
        poses = [
            ((.38, .16, .78), (.55, .16, .45), (.40, .20, .60)),
            ((-.38, .16, .78), (-.55, .16, .45), (-.40, .20, .60)),
        ]
        for arm, sign in ((12, 1), (15, -1)):
            targets = [tuple(sign * abs(p[0]) if i == 0 else p[i] for i in range(3)) for p in poses[0]]
            start = targets[segment]
            end = targets[(segment + 1) % 3]
            target = _smooth(start, end, fraction)
            k.limb(bones, result, arm, target, (sign, -1, 0), k.axis_x(math.pi / 2))
        return result

    if exercise == "forge-towel-wring":
        # Both hands hold opposite ends of a towel in front of the sternum.
        rotation = k.axis_x(-math.pi / 2)
        _hands(bones, result, k,
               [(.21, 1.27, .23), (-.21, 1.27, .23)],
               rotation)
        result[14] = (None, k.axis_z(.62 * wave))
        result[17] = (None, k.axis_z(-.62 * wave))
        return result

    raise ValueError(f"Unknown Forge motion: {exercise}")


def equipment_pose(bones, time, exercise, k, squat_pose=None):
    result = pose(bones, time, exercise, k, squat_pose)
    if exercise == "forge-shrug-barbell":
        amount = (1 - math.cos(2 * math.pi * time / 4)) / 2
        return {"barbell": {"translation": (0, .96 + .045 * amount, .04), "rotation": k.IDENTITY}}
    if exercise == "forge-shrug-band":
        world, rotations = k.forward(bones, result)
        left = k.add(world[14], k.rotate(PALM["left"], rotations[14]))
        right = k.add(world[17], k.rotate(PALM["right"], rotations[17]))
        end = k.scale(k.add(left, right), .5)
        return {"elasticBand": {"start": (0, .025, .02), "end": end}}
    return {}
