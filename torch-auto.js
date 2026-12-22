(function (root) {
  function skapaTorchAuto() {
    var morkSedan = null;
    var ljusSedan = null;
    var senVaxel = null;
    var autoPa = false;
    var manuell = false;

    function nollstallRaknare() {
      morkSedan = null;
      ljusSedan = null;
    }

    return {
      pausaManuell: function () {
        manuell = true;
        nollstallRaknare();
      },
      nyKamerasession: function () {
        manuell = false;
        autoPa = false;
        senVaxel = 0;
        nollstallRaknare();
      },
      arAutoPa: function () { return autoPa; },
      arManuell: function () { return manuell; },
      bekrafta: function (beslut, nu) {
        if (beslut === 'on') autoPa = true;
        if (beslut === 'off') autoPa = false;
        senVaxel = nu || Date.now();
        nollstallRaknare();
      },
      aterstall: function (pa) {
        autoPa = !!pa;
        nollstallRaknare();
      },
      prova: function (luma, nu, installning) {
        if (!installning || !installning.aktiv || manuell) {
          nollstallRaknare();
          return null;
        }
        if (senVaxel != null && nu - senVaxel < 6000) return null;
        if (!autoPa) {
          if (luma < 42) {
            if (morkSedan == null) morkSedan = nu;
            if (nu - morkSedan >= 1800) {
              return 'on';
            }
          } else {
            morkSedan = null;
          }
          return null;
        }
        if (luma > 135) {
          if (ljusSedan == null) ljusSedan = nu;
          if (nu - ljusSedan >= 3600) {
            return 'off';
          }
        } else {
          ljusSedan = null;
        }
        return null;
      }
    };
  }

  function lumaFranVideo(video) {
    if (!video || !video.videoWidth) return null;
    var canvas = lumaFranVideo.canvas || (lumaFranVideo.canvas = document.createElement('canvas'));
    canvas.width = 32;
    canvas.height = 32;
    var ctx = canvas.getContext('2d');
    if (!ctx) return null;
    try {
      ctx.drawImage(video, 0, 0, 32, 32);
      var data = ctx.getImageData(0, 0, 32, 32).data;
      var sum = 0;
      for (var i = 0; i < data.length; i += 4) {
        sum += 0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2];
      }
      return sum / (data.length / 4);
    } catch (e) {
      return null;
    }
  }

  var api = { skapa: skapaTorchAuto, lumaFranVideo: lumaFranVideo };
  root.PickrTorchAuto = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : global);
