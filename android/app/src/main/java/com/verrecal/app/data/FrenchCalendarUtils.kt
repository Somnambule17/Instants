package com.verrecal.app.data

import java.time.LocalDate
import java.time.temporal.WeekFields
import java.util.Locale

object FrenchCalendarUtils {

    val MONTH_NAMES_FR = listOf(
        "Janvier", "Février", "Mars", "Avril", "Mai", "Juin",
        "Juillet", "Août", "Septembre", "Octobre", "Novembre", "Décembre"
    )

    val WEEKDAYS_SHORT = listOf("L", "M", "M", "J", "V", "S", "D")
    val WEEKDAYS_LONG = listOf("Lun", "Mar", "Mer", "Jeu", "Ven", "Sam", "Dim")
    val WEEKDAYS_FULL = listOf("Lundi", "Mardi", "Mercredi", "Jeudi", "Vendredi", "Samedi", "Dimanche")

    fun isoWeekNumber(date: LocalDate): Int {
        return date.get(WeekFields.of(Locale.FRANCE).weekOfWeekBasedYear())
    }

    private fun easterSunday(year: Int): LocalDate {
        val a = year % 19
        val b = year / 100
        val c = year % 100
        val d = b / 4
        val e = b % 4
        val f = (b + 8) / 25
        val g = (b - f + 1) / 3
        val h = (19 * a + b - d - g + 15) % 30
        val i = c / 4
        val k = c % 4
        val l = (32 + 2 * e + 2 * i - h - k) % 7
        val m = (a + 11 * h + 22 * l) / 451
        val month = (h + l - 7 * m + 114) / 31
        val day = ((h + l - 7 * m + 114) % 31) + 1
        return LocalDate.of(year, month, day)
    }

    fun frenchHolidays(year: Int): Map<LocalDate, String> {
        val easter = easterSunday(year)
        return mapOf(
            LocalDate.of(year, 1, 1) to "Jour de l'An",
            easter.plusDays(1) to "Lundi de Pâques",
            LocalDate.of(year, 5, 1) to "Fête du Travail",
            LocalDate.of(year, 5, 8) to "Victoire 1945",
            easter.plusDays(39) to "Ascension",
            easter.plusDays(50) to "Lundi de Pentecôte",
            LocalDate.of(year, 7, 14) to "Fête nationale",
            LocalDate.of(year, 8, 15) to "Assomption",
            LocalDate.of(year, 11, 1) to "Toussaint",
            LocalDate.of(year, 11, 11) to "Armistice 1918",
            LocalDate.of(year, 12, 25) to "Noël"
        )
    }
}
