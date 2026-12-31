package com.sueo42.app;

import android.content.ContentResolver;
import android.content.ContentValues;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.os.Environment;
import android.provider.MediaStore;
import android.provider.Settings;
import android.util.Base64;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.IOException;
import java.io.OutputStream;

/** 화면(js/native.js)이 부르는 폰 쪽 일 두 가지: 내가 만든 그림을 사진첩에 넣기, 이 앱의 폰 설정 열기. */
@CapacitorPlugin(name = "AppTools")
public class AppTools extends Plugin {

    /** 사진첩의 '수어42' 앨범에 그림 한 장을 넣는다. 안드로이드 10부터는 권한을 묻지 않고 자기 그림을 넣을 수 있다(8·9 에서는 버튼을 안 보여 줌). */
    @PluginMethod
    public void saveImage(PluginCall call) {
        String data = call.getString("data");
        if (data == null || Build.VERSION.SDK_INT < Build.VERSION_CODES.Q) {
            call.reject("cannot save");
            return;
        }
        ContentResolver box = getContext().getContentResolver();
        ContentValues about = new ContentValues();
        about.put(MediaStore.Images.Media.DISPLAY_NAME, call.getString("name", "sueo42.gif"));
        about.put(MediaStore.Images.Media.MIME_TYPE, call.getString("type", "image/gif"));
        about.put(MediaStore.Images.Media.RELATIVE_PATH, Environment.DIRECTORY_PICTURES + "/수어42");
        about.put(MediaStore.Images.Media.IS_PENDING, 1);
        Uri spot = null;
        try {
            spot = box.insert(MediaStore.Images.Media.getContentUri(MediaStore.VOLUME_EXTERNAL_PRIMARY), about);
            if (spot == null) throw new IOException("no place");
            try (OutputStream out = box.openOutputStream(spot)) {
                if (out == null) throw new IOException("no stream");
                out.write(Base64.decode(data, Base64.DEFAULT));
            }
            about.clear();
            about.put(MediaStore.Images.Media.IS_PENDING, 0);
            box.update(spot, about, null, null);
            call.resolve();
        } catch (Exception e) {
            if (spot != null) box.delete(spot, null, null);
            call.reject("not saved", e);
        }
    }

    /** 카메라를 막아 둔 사람이 다시 켤 수 있게 이 앱의 설정 화면을 연다. */
    @PluginMethod
    public void openSettings(PluginCall call) {
        Uri me = Uri.fromParts("package", getContext().getPackageName(), null);
        Intent page = new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, me).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        getContext().startActivity(page);
        call.resolve();
    }
}
