package com.bimzy27.streakbound;

import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import java.util.Locale;
import org.json.JSONArray;
import org.json.JSONObject;

/**
 * What the widget should show at one moment. The app writes down how the next days will go if nothing is done
 * (src/widget/snapshot.ts), so the fight moves on and a new day starts while the app is closed. Taps on the widget
 * wait in a queue until the app takes them over, and are already counted here.
 */
final class WidgetState {

    static final class Habit {
        String id, name, icon, act, target;
        int color;
        double value, goal, step;
        boolean ticked; // ticked on the widget, and the app has not taken it over yet

        boolean done() {
            return value >= goal;
        }
    }

    /** The app's words in the person's language, as {@code snapshot.ts} wrote them. Empty before the app was opened once, and after an update until it is. */
    private JSONObject words = new JSONObject();
    Locale locale = Locale.getDefault();
    boolean ready, ai;
    /** Whether the person logs food. Until the app has said so, the plate for it stays. */
    boolean diary = true;
    int level = 1, wave = 1, streak, chests, stored, dark = 0xFF0C2423;
    float part;
    String foe = "", next = "";
    final List<Habit> habits = new ArrayList<>();

    static LocalDate day(long now) {
        return Instant.ofEpochMilli(now).atZone(ZoneId.systemDefault()).toLocalDate();
    }

    static WidgetState at(JSONObject snap, JSONArray queue, long now) {
        WidgetState s = new WidgetState();
        if (snap == null) return s;
        s.ready = true;
        if (snap.optJSONObject("words") != null) {
            s.words = snap.optJSONObject("words");
            s.locale = Locale.forLanguageTag(s.words.optString("lang", "en"));
        }
        s.ai = snap.optBoolean("ai");
        s.diary = snap.optBoolean("diary", true);
        s.level = snap.optInt("level", 1);
        s.chests = snap.optInt("chests");
        s.dark = (int) snap.optLong("dark", 0xFF0C2423L);
        JSONArray waves = snap.optJSONArray("waves");
        for (int i = 0; waves != null && i < waves.length(); i++) {
            JSONArray w = waves.optJSONArray(i);
            if (i > 0 && w.optLong(0) > now) break;
            s.wave = w.optInt(1, 1);
            s.part = (float) w.optDouble(2, 0);
        }
        String today = day(now).toString();
        JSONArray days = snap.optJSONArray("days");
        JSONObject d = null;
        boolean exact = false;
        for (int i = 0; days != null && i < days.length() && !exact; i++) {
            d = days.optJSONObject(i);
            exact = today.equals(d.optString("d"));
        }
        if (d == null) return s;
        s.streak = exact ? d.optInt("streak") : 0;
        s.foe = exact ? d.optString("foe") : "";
        s.next = exact ? d.optString("next") : "";
        JSONArray list = d.optJSONArray("habits");
        for (int i = 0; list != null && i < list.length(); i++) {
            JSONObject o = list.optJSONObject(i);
            Habit h = new Habit();
            h.id = o.optString("id");
            h.name = o.optString("name");
            h.icon = o.optString("icon");
            h.act = o.optString("act");
            h.target = o.optString("to");
            h.color = (int) o.optLong("color");
            h.value = exact ? o.optDouble("v", 0) : 0;
            h.goal = o.optDouble("goal", 1);
            h.step = o.optDouble("step", 1);
            s.habits.add(h);
        }
        Set<String> stored = new HashSet<>();
        for (int i = 0; i < queue.length(); i++) {
            JSONObject q = queue.optJSONObject(i);
            String id = q.optString("id"), on = q.optString("d");
            boolean same = today.equals(on);
            // The app has not seen the earlier taps, so the streak it worked out no longer holds.
            if (!same) s.streak = 0;
            boolean counts = !same;
            for (Habit h : s.habits) {
                if (!same || !h.id.equals(id)) continue;
                if (q.has("add")) h.value += q.optDouble("add"); else if (!h.done()) { h.value = h.goal; h.ticked = true; }
                counts = h.done();
            }
            if (counts) stored.add(on + id);
        }
        s.stored = stored.size();
        return s;
    }

    Habit find(String id) {
        for (Habit h : habits) if (h.id.equals(id)) return h;
        return null;
    }

    /** What waits for a tap. Before the app was opened once, that is the app itself (see {@code StreakWidget.note}). */
    String note() {
        if (stored > 0) {
            JSONArray all = words.optJSONArray("stored");
            String own = all == null ? "" : all.optString(stored - 1);
            return own.isEmpty() ? "Tap to unleash " + stored + (stored == 1 ? " habit" : " habits") : own;
        }
        if (chests > 0) return say("chests", chests + (chests == 1 ? " chest" : " chests") + " to open");
        // The boss of the day, and once nothing is open any more the one after him.
        boolean open = false;
        for (Habit h : habits) open |= !h.done();
        String who = open ? foe : next;
        return who.isEmpty() ? null : say(open ? "foe" : "next", open ? "Boss of the day: {foe}" : "Next up: {foe}").replace("{foe}", who);
    }

    /** What the app calls this, or the English for it. */
    String say(String key, String english) {
        String own = words.optString(key);
        return own.isEmpty() ? english : own;
    }

    /** The same with a number in it, written the way the person's language writes it. */
    String say(String key, String english, int n) {
        return say(key, english).replace("{n}", String.format(locale, "%,d", n));
    }
}
