"""Cluster bomb plant positions into named map sites."""

SITE_COUNT = {"haven": 3, "lotus": 3}


def _distance_squared(first, second):
    return (first[0] - second[0]) ** 2 + (first[1] - second[1]) ** 2


def cluster_sites(points, k):
    """Return deterministic k-means centers for a set of plant positions."""
    points = sorted((float(x), float(y)) for x, y in points)
    if k < 1 or len(set(points)) < k:
        raise ValueError("fewer than k distinct points")

    centers = [points[0]]
    while len(centers) < k:
        farthest = max(
            points,
            key=lambda point: min(_distance_squared(point, center) for center in centers),
        )
        centers.append(farthest)

    assignments = None
    for _ in range(50):
        next_assignments = tuple(
            min(range(k), key=lambda index: _distance_squared(point, centers[index]))
            for point in points
        )
        if next_assignments == assignments:
            break
        assignments = next_assignments

        groups = [[] for _ in range(k)]
        for point, assignment in zip(points, assignments):
            groups[assignment].append(point)
        centers = [
            (
                sum(point[0] for point in group) / len(group),
                sum(point[1] for point in group) / len(group),
            )
            if group
            else centers[index]
            for index, group in enumerate(groups)
        ]

    return sorted(centers)


def _alphabetical_fallback(centers):
    """Assign fallback letters by horizontal center position."""
    letters = [None] * len(centers)
    for letter_index, center_index in enumerate(
        sorted(range(len(centers)), key=lambda index: (centers[index][0], centers[index][1]))
    ):
        letters[center_index] = chr(ord("A") + letter_index)
    return letters


def name_sites(map_name, centers, callouts):
    """Name each center from the nearest unused Site callout letter."""
    map_data = callouts.get(map_name.lower()) or {}
    site_callouts = [
        callout
        for callout in map_data.get("callouts", [])
        if callout.get("region") == "Site"
    ]
    if not site_callouts:
        return _alphabetical_fallback(centers)

    preferences = []
    for center in centers:
        by_letter = {}
        for callout in site_callouts:
            letter = callout["super"]
            distance = _distance_squared(center, (callout["x"], callout["y"]))
            if letter not in by_letter or distance < by_letter[letter]:
                by_letter[letter] = distance
        preferences.append(sorted(by_letter.items(), key=lambda item: (item[1], item[0])))

    assigned = [None] * len(centers)
    preferred_by_letter = {}
    for center_index, options in enumerate(preferences):
        preferred_by_letter.setdefault(options[0][0], []).append(center_index)

    displaced = []
    for letter, contenders in preferred_by_letter.items():
        winner = min(
            contenders,
            key=lambda index: (preferences[index][0][1], index),
        )
        assigned[winner] = letter
        displaced.extend(index for index in contenders if index != winner)

    used_letters = set(assigned)
    for center_index in sorted(
        displaced, key=lambda index: (preferences[index][0][1], index)
    ):
        for letter, _ in preferences[center_index]:
            if letter not in used_letters:
                assigned[center_index] = letter
                used_letters.add(letter)
                break
        else:
            letter_index = 0
            while True:
                letter = chr(ord("A") + letter_index)
                if letter not in used_letters:
                    assigned[center_index] = letter
                    used_letters.add(letter)
                    break
                letter_index += 1

    return assigned


def build_sites(plants, callouts, minimum=40):
    """Build site centers, callout letters, and nearest-center plant counts."""
    sites = {}
    for map_name, points in plants.items():
        if len(points) < minimum:
            continue

        k = SITE_COUNT.get(map_name.lower(), 2)
        centers = cluster_sites(points, k)
        counts = [0] * len(centers)
        for point in points:
            nearest = min(
                range(len(centers)),
                key=lambda index: _distance_squared(point, centers[index]),
            )
            counts[nearest] += 1

        sites[map_name] = {
            "centers": [[round(x), round(y)] for x, y in centers],
            "letters": name_sites(map_name, centers, callouts),
            "counts": counts,
        }
    return sites


def site_of(sites_for_map, x, y):
    """Return the letter for the site center nearest to a position."""
    centers = sites_for_map["centers"]
    nearest = min(
        range(len(centers)),
        key=lambda index: _distance_squared((x, y), centers[index]),
    )
    return sites_for_map["letters"][nearest]