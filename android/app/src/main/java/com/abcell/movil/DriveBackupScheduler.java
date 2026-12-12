package com.abcell.movil;

import android.content.Context;
import android.content.SharedPreferences;

import androidx.work.Constraints;
import androidx.work.ExistingPeriodicWorkPolicy;
import androidx.work.NetworkType;
import androidx.work.PeriodicWorkRequest;
import androidx.work.WorkManager;
import androidx.work.OneTimeWorkRequest;

import java.util.Calendar;
import java.util.concurrent.TimeUnit;

public class DriveBackupScheduler {

    private static final String PREFS = "abcell_drive";
    private static final String KEY_FREQ = "frequency";
    private static final String KEY_TIME = "time";
    private static final String WORK_NAME = "abcell-drive-backup";
    private static final String WORK_NAME_IMMEDIATE = "abcell-drive-backup-now";

    public static void apply(Context context, String frequency, String time) {
        SharedPreferences prefs = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        prefs.edit()
            .putString(KEY_FREQ, frequency == null ? "off" : frequency)
            .putString(KEY_TIME, time == null ? "02:00" : time)
            .apply();

        WorkManager wm = WorkManager.getInstance(context);
        wm.cancelUniqueWork(WORK_NAME);

        if ("off".equals(frequency)) {
            return;
        }

        long periodDays;
        switch (frequency) {
            case "weekly":
                periodDays = 7;
                break;
            // case "monthly"
            default:
                periodDays = 30;
                break;
        }
        if ("daily".equals(frequency)) periodDays = 1;

        long initialDelayMs = computeInitialDelay(time, periodDays);
        PeriodicWorkRequest request = new PeriodicWorkRequest.Builder(DriveBackupWorker.class, periodDays, TimeUnit.DAYS)
            .setConstraints(new Constraints.Builder()
                .setRequiredNetworkType(NetworkType.CONNECTED)
                .build())
            .setInitialDelay(initialDelayMs, TimeUnit.MILLISECONDS)
            .addTag("drive-backup")
            .build();
        wm.enqueueUniquePeriodicWork(WORK_NAME, ExistingPeriodicWorkPolicy.UPDATE, request);
    }

    public static void cancel(Context context) {
        WorkManager.getInstance(context).cancelUniqueWork(WORK_NAME);
        WorkManager.getInstance(context).cancelUniqueWork(WORK_NAME_IMMEDIATE);
    }

    public static void enqueueNow(Context context) {
        OneTimeWorkRequest request = new OneTimeWorkRequest.Builder(DriveBackupWorker.class)
            .setConstraints(new Constraints.Builder()
                .setRequiredNetworkType(NetworkType.CONNECTED)
                .build())
            .build();
        WorkManager.getInstance(context).enqueueUniqueWork(WORK_NAME_IMMEDIATE, androidx.work.ExistingWorkPolicy.REPLACE, request);
    }

    private static long computeInitialDelay(String time, long periodDays) {
        int hour = 2;
        int minute = 0;
        try {
            String[] parts = (time == null ? "02:00" : time).split(":");
            if (parts.length == 2) {
                hour = Integer.parseInt(parts[0]);
                minute = Integer.parseInt(parts[1]);
            }
        } catch (Exception ignored) {
        }
        Calendar now = Calendar.getInstance();
        Calendar target = (Calendar) now.clone();
        target.set(Calendar.HOUR_OF_DAY, hour);
        target.set(Calendar.MINUTE, minute);
        target.set(Calendar.SECOND, 0);
        target.set(Calendar.MILLISECOND, 0);
        if (target.getTimeInMillis() <= now.getTimeInMillis()) {
            target.add(Calendar.DAY_OF_YEAR, (int) periodDays);
        }
        return Math.max(0L, target.getTimeInMillis() - now.getTimeInMillis());
    }
}
