# GeoComply: the location check Skillz uses for cash play. Skillz.framework loads it at launch, so the app
# crashes without it ("Library not loaded: @rpath/GeoComplySDK.framework", build 22).
# It is not in the Skillz CocoaPod (checked 8 Dec 2026); it comes from the Skillz iOS SDK download (GeocomplySDKs folder,
# GeoComply 2.17.0 in Skillz 2026.0.311). It is licensed code and this repo is public, so only the encrypted
# GeoComplySDK.xcframework.tgz.enc is committed. To decrypt it (CI does this with the GEOCOMPLY_KEY secret):
#   openssl enc -d -aes-256-cbc -md sha256 -pbkdf2 -iter 200000 -pass env:GEOCOMPLY_KEY \
#     -in GeoComplySDK.xcframework.tgz.enc | tar xzf -
Pod::Spec.new do |s|
  s.name                = 'GeoComplySDK'
  s.version             = '2.17.0'
  s.summary             = 'GeoComply SDK, shipped with the Skillz iOS SDK'
  s.homepage            = 'https://developers.skillz.com'
  s.license             = { :type => 'Proprietary', :text => 'Distributed with the Skillz SDK' }
  s.authors             = { 'GeoComply' => 'support@geocomply.com' }
  s.source              = { :path => '.' }
  s.platform            = :ios, '15.0'
  s.vendored_frameworks = 'GeoComplySDK.xcframework'
end
