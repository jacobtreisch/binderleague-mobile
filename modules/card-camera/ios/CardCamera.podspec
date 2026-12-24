Pod::Spec.new do |s|
  s.name           = 'CardCamera'
  s.version        = '1.0.0'
  s.summary        = 'Live card camera for Binder League: outlines the card and snaps it when it is steady.'
  s.description    = s.summary
  s.license        = 'UNLICENSED'
  s.author         = 'Binder League'
  s.homepage       = 'https://binderleague.com'
  s.platforms      = { :ios => '15.1' }
  s.swift_version  = '5.9'
  s.source         = { git: '' }
  s.static_framework = true

  s.dependency 'ExpoModulesCore'

  s.pod_target_xcconfig = {
    'DEFINES_MODULE' => 'YES',
  }

  s.source_files = "**/*.{h,m,swift}"
end
